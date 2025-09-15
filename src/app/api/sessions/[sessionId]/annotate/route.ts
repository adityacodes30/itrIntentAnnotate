import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface AnnotationUpdate {
  entityId: string;
  intentCategory?: string;
  customNarration?: string;
}

interface NonUpiAnnotationUpdate {
  transactionId: string;
  intentCategory?: string;
  customNarration?: string;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;
    const body = await request.json();
    const { annotations, nonUpiAnnotations }: { 
      annotations: AnnotationUpdate[], 
      nonUpiAnnotations?: NonUpiAnnotationUpdate[] 
    } = body;

    // Update unique entities with annotations
    for (const annotation of annotations) {
      await prisma.uniqueEntity.update({
        where: { id: annotation.entityId },
        data: {
          intentCategory: annotation.intentCategory,
          customNarration: annotation.customNarration,
          isAnnotated: true,
        },
      });
    }

    // Update corresponding transactions with intent categories
    for (const annotation of annotations) {
      const entity = await prisma.uniqueEntity.findUnique({
        where: { id: annotation.entityId },
      });

      if (entity) {
        await prisma.transaction.updateMany({
          where: {
            sessionId,
            extractedName: entity.name,
            isUPI: true,
          },
          data: {
            intentCategory: annotation.intentCategory,
            customNarration: annotation.customNarration,
          },
        });
      }
    }

    // Update non-UPI transactions with annotations
    if (nonUpiAnnotations) {
      for (const annotation of nonUpiAnnotations) {
        await prisma.transaction.update({
          where: { id: annotation.transactionId },
          data: {
            intentCategory: annotation.intentCategory,
            customNarration: annotation.customNarration,
          },
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Annotation error:', error);
    return NextResponse.json(
      { error: 'Failed to save annotations' },
      { status: 500 }
    );
  }
}
