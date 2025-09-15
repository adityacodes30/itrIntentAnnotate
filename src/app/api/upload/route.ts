import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseCSV, processTransaction, extractUniqueEntities } from '@/lib/csv-utils';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Check file type
    if (!file.name.endsWith('.csv')) {
      return NextResponse.json({ error: 'Please upload a CSV file' }, { status: 400 });
    }

    // Read file content
    const csvContent = await file.text();
    
    // Parse CSV
    const csvTransactions = await parseCSV(csvContent);
    
    if (csvTransactions.length === 0) {
      return NextResponse.json({ error: 'CSV file is empty or invalid' }, { status: 400 });
    }

    // Process transactions
    const processedTransactions = csvTransactions.map(processTransaction);
    
    // Extract unique entities for UPI transactions
    const uniqueEntities = extractUniqueEntities(processedTransactions);
    
    // Create session in database
    const session = await prisma.session.create({
      data: {
        fileName: file.name,
        processed: false,
      },
    });

    // Save transactions to database
    await prisma.transaction.createMany({
      data: processedTransactions.map(transaction => ({
        sessionId: session.id,
        slNo: transaction.slNo,
        transactionDate: transaction.transactionDate,
        valueDate: transaction.valueDate,
        description: transaction.description,
        chqRefNo: transaction.chqRefNo,
        amount: transaction.amount,
        drCr: transaction.drCr,
        balance: transaction.balance,
        balanceDrCr: transaction.balanceDrCr,
        isUPI: transaction.isUPI,
        extractedName: transaction.extractedName,
      })),
    });

    // Save unique entities to database
    if (uniqueEntities.size > 0) {
      await prisma.uniqueEntity.createMany({
        data: Array.from(uniqueEntities.entries()).map(([name, occurrences]) => ({
          sessionId: session.id,
          name,
          occurrences,
        })),
      });
    }

    return NextResponse.json({
      success: true,
      sessionId: session.id,
      totalTransactions: processedTransactions.length,
      upiTransactions: processedTransactions.filter(t => t.isUPI).length,
      uniqueEntities: uniqueEntities.size,
    });

  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { error: 'Failed to process file. Please check the CSV format.' },
      { status: 500 }
    );
  }
}
