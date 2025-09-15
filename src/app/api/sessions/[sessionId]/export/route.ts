import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import Papa from 'papaparse';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        transactions: {
          orderBy: { slNo: 'asc' },
        },
      },
    });

    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Prepare data for CSV export
    const csvData = session.transactions.map(transaction => {
      let intentOfTransaction = '';
      
      if (transaction.intentCategory) {
        if (transaction.customNarration) {
          intentOfTransaction = transaction.customNarration;
        } else if (transaction.extractedName && transaction.isUPI) {
          // For ALL categories with UPI entity names, add direction based on Dr/Cr
          const direction = transaction.drCr === 'DR' ? 'to' : 'from';
          
          // Handle special to/from categories
          if (transaction.intentCategory === 'Payment to/from friend') {
            intentOfTransaction = `Payment ${direction} friend - ${transaction.extractedName}`;
          } else if (transaction.intentCategory === 'Payment to/from vendor') {
            intentOfTransaction = `Payment ${direction} vendor - ${transaction.extractedName}`;
          } else {
            // For all other categories, add direction: "Category to/from Name"
            intentOfTransaction = `${transaction.intentCategory} ${direction} ${transaction.extractedName}`;
          }
        } else if (transaction.intentCategory.includes('friend') && transaction.extractedName) {
          // Handle legacy friend categories
          intentOfTransaction = `${transaction.intentCategory} - ${transaction.extractedName}`;
        } else if (transaction.intentCategory.includes('vendor') && transaction.extractedName) {
          // Handle legacy vendor categories
          intentOfTransaction = `${transaction.intentCategory} - ${transaction.extractedName}`;
        } else {
          intentOfTransaction = transaction.intentCategory;
        }
      } else if (transaction.isUPI && transaction.extractedName) {
        // Default to vendor for unannotated UPI transactions
        const direction = transaction.drCr === 'DR' ? 'to' : 'from';
        intentOfTransaction = `Payment ${direction} vendor - ${transaction.extractedName}`;
      } else {
        // Non-UPI transactions without annotation
        intentOfTransaction = 'Unclassified';
      }

      return {
        'Sl. No.': transaction.slNo,
        'Transaction Date': transaction.transactionDate.toLocaleString('en-IN'),
        'Value Date': transaction.valueDate.toLocaleDateString('en-IN'),
        'Description': transaction.description,
        'Chq / Ref No.': transaction.chqRefNo || '',
        'Amount': transaction.amount.toFixed(2),
        'Dr / Cr': transaction.drCr,
        'Balance': transaction.balance.toFixed(2),
        'Dr / Cr_Balance': transaction.balanceDrCr,
        'Intent of Transaction': intentOfTransaction,
      };
    });

    // Convert to CSV
    const csv = Papa.unparse(csvData);

    // Return CSV file
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="annotated_${session.fileName}"`,
      },
    });

  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json(
      { error: 'Failed to export CSV' },
      { status: 500 }
    );
  }
}
