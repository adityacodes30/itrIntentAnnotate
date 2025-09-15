'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Download, Users, CreditCard, Check, X } from 'lucide-react';
import { INTENT_CATEGORIES, type IntentCategory } from '@/lib/csv-utils';

interface UniqueEntity {
  id: string;
  name: string;
  occurrences: number;
  intentCategory?: string;
  customNarration?: string;
  isAnnotated: boolean;
}

interface Transaction {
  id: string;
  description: string;
  amount: number;
  drCr: string;
  isUPI: boolean;
  extractedName?: string;
  transactionDate: string;
  intentCategory?: string;
  customNarration?: string;
}

interface SessionData {
  id: string;
  fileName: string;
  uploadedAt: string;
  processed: boolean;
  uniqueEntities: UniqueEntity[];
  transactions: Transaction[];
}

export default function AnnotatePage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.sessionId as string;

  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentStep, setCurrentStep] = useState<'upi' | 'non-upi' | 'export'>('upi');
  const [annotations, setAnnotations] = useState<Map<string, { intentCategory?: string; customNarration?: string }>>(new Map());
  const [nonUpiAnnotations, setNonUpiAnnotations] = useState<Map<string, { intentCategory?: string; customNarration?: string }>>(new Map());

  useEffect(() => {
    fetchSessionData();
  }, [sessionId]);

  const fetchSessionData = async () => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}`);
      if (response.ok) {
        const data = await response.json();
        setSessionData(data);
        
        // Initialize annotations from existing data
        const existingAnnotations = new Map();
        data.uniqueEntities.forEach((entity: UniqueEntity) => {
          if (entity.isAnnotated) {
            existingAnnotations.set(entity.id, {
              intentCategory: entity.intentCategory,
              customNarration: entity.customNarration,
            });
          }
        });
        setAnnotations(existingAnnotations);

        // Initialize non-UPI annotations from existing transaction data
        const existingNonUpiAnnotations = new Map();
        data.transactions.forEach((transaction: Transaction) => {
          if (!transaction.isUPI && (transaction.intentCategory || transaction.customNarration)) {
            existingNonUpiAnnotations.set(transaction.id, {
              intentCategory: transaction.intentCategory,
              customNarration: transaction.customNarration,
            });
          }
        });
        setNonUpiAnnotations(existingNonUpiAnnotations);
      } else {
        alert('Session not found');
        router.push('/');
      }
    } catch (error) {
      console.error('Error fetching session:', error);
      alert('Failed to load session data');
    } finally {
      setLoading(false);
    }
  };

  const handleAnnotationChange = (entityId: string, field: 'intentCategory' | 'customNarration', value: string) => {
    setAnnotations(prev => {
      const newAnnotations = new Map(prev);
      const existing = newAnnotations.get(entityId) || {};
      newAnnotations.set(entityId, { ...existing, [field]: value });
      return newAnnotations;
    });
  };

  const handleNonUpiAnnotationChange = (transactionId: string, field: 'intentCategory' | 'customNarration', value: string) => {
    setNonUpiAnnotations(prev => {
      const newAnnotations = new Map(prev);
      const existing = newAnnotations.get(transactionId) || {};
      newAnnotations.set(transactionId, { ...existing, [field]: value });
      return newAnnotations;
    });
  };

  const saveAnnotations = async () => {
    setSaving(true);
    try {
      const annotationArray = Array.from(annotations.entries()).map(([entityId, annotation]) => ({
        entityId,
        ...annotation,
      }));

      const nonUpiAnnotationArray = Array.from(nonUpiAnnotations.entries()).map(([transactionId, annotation]) => ({
        transactionId,
        ...annotation,
      }));

      const response = await fetch(`/api/sessions/${sessionId}/annotate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          annotations: annotationArray, 
          nonUpiAnnotations: nonUpiAnnotationArray 
        }),
      });

      if (response.ok) {
        await fetchSessionData(); // Refresh data
        if (currentStep === 'upi') {
          setCurrentStep('non-upi');
        } else {
          setCurrentStep('export');
        }
      } else {
        alert('Failed to save annotations');
      }
    } catch (error) {
      console.error('Error saving annotations:', error);
      alert('Failed to save annotations');
    } finally {
      setSaving(false);
    }
  };

  const exportCSV = async () => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}/export`);
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `annotated_${sessionData?.fileName || 'transactions.csv'}`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        alert('Failed to export CSV');
      }
    } catch (error) {
      console.error('Export error:', error);
      alert('Failed to export CSV');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4 mx-auto"></div>
          <p className="text-lg font-medium text-gray-700">Loading session data...</p>
        </div>
      </div>
    );
  }

  if (!sessionData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-medium text-gray-700">Session not found</p>
          <button
            onClick={() => router.push('/')}
            className="mt-4 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const upiEntities = sessionData.uniqueEntities.filter(entity => 
    sessionData.transactions.some(t => t.isUPI && t.extractedName === entity.name)
  );

  const nonUpiTransactions = sessionData.transactions.filter(t => !t.isUPI);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push('/')}
                className="flex items-center space-x-2 text-gray-600 hover:text-gray-900"
              >
                <ArrowLeft className="h-5 w-5" />
                <span>Back to Home</span>
              </button>
              <div className="h-6 border-l border-gray-300"></div>
              <h1 className="text-xl font-semibold text-gray-900">
                Annotate Transactions
              </h1>
            </div>
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <span>File: {sessionData.fileName}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div className={`flex items-center space-x-2 ${currentStep === 'upi' ? 'text-blue-600' : currentStep === 'non-upi' || currentStep === 'export' ? 'text-green-600' : 'text-gray-400'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'upi' ? 'bg-blue-600 text-white' : currentStep === 'non-upi' || currentStep === 'export' ? 'bg-green-600 text-white' : 'bg-gray-300'}`}>
                {currentStep === 'non-upi' || currentStep === 'export' ? <Check className="h-5 w-5" /> : '1'}
              </div>
              <span className="font-medium">UPI Transactions</span>
            </div>
            <div className={`w-full h-0.5 mx-4 ${currentStep === 'non-upi' || currentStep === 'export' ? 'bg-green-600' : 'bg-gray-300'}`}></div>
            <div className={`flex items-center space-x-2 ${currentStep === 'non-upi' ? 'text-blue-600' : currentStep === 'export' ? 'text-green-600' : 'text-gray-400'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'non-upi' ? 'bg-blue-600 text-white' : currentStep === 'export' ? 'bg-green-600 text-white' : 'bg-gray-300'}`}>
                {currentStep === 'export' ? <Check className="h-5 w-5" /> : '2'}
              </div>
              <span className="font-medium">Non-UPI Transactions</span>
            </div>
            <div className={`w-full h-0.5 mx-4 ${currentStep === 'export' ? 'bg-green-600' : 'bg-gray-300'}`}></div>
            <div className={`flex items-center space-x-2 ${currentStep === 'export' ? 'text-blue-600' : 'text-gray-400'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'export' ? 'bg-blue-600 text-white' : 'bg-gray-300'}`}>
                3
              </div>
              <span className="font-medium">Export</span>
            </div>
          </div>
        </div>

        {currentStep === 'upi' && (
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Users className="h-5 w-5 text-blue-600" />
                  <h2 className="text-lg font-medium text-gray-900">
                    UPI Transaction Entities ({upiEntities.length})
                  </h2>
                </div>
                <button
                  onClick={saveAnnotations}
                  disabled={saving}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium py-2 px-4 rounded-lg flex items-center space-x-2"
                >
                  {saving && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>}
                  <span>{saving ? 'Saving...' : 'Continue to Non-UPI'}</span>
                </button>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                Annotate unique UPI transaction entities with intent categories
              </p>
            </div>
            <div className="divide-y divide-gray-200">
              {upiEntities.map((entity) => {
                const annotation = annotations.get(entity.id) || {};
                return (
                  <div key={entity.id} className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="text-lg font-medium text-gray-900 mb-2">
                          {entity.name}
                        </h3>
                        <p className="text-sm text-gray-600 mb-4">
                          {entity.occurrences} transaction{entity.occurrences > 1 ? 's' : ''}
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Intent Category
                            </label>
                            <select
                              value={annotation.intentCategory || ''}
                              onChange={(e) => handleAnnotationChange(entity.id, 'intentCategory', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 bg-white"
                            >
                              <option value="">Select category...</option>
                              {INTENT_CATEGORIES.map((category) => (
                                <option key={category} value={category}>
                                  {category}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Custom Narration (Optional)
                            </label>
                            <input
                              type="text"
                              value={annotation.customNarration || ''}
                              onChange={(e) => handleAnnotationChange(entity.id, 'customNarration', e.target.value)}
                              placeholder="Enter custom description..."
                              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {currentStep === 'non-upi' && (
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <CreditCard className="h-5 w-5 text-blue-600" />
                  <h2 className="text-lg font-medium text-gray-900">
                    Non-UPI Transactions ({nonUpiTransactions.length})
                  </h2>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setCurrentStep('upi')}
                    className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-4 rounded-lg"
                  >
                    Back to UPI
                  </button>
                  <button
                    onClick={() => setCurrentStep('export')}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg"
                  >
                    Continue to Export
                  </button>
                </div>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                Review and annotate non-UPI transactions
              </p>
            </div>
            <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
              {nonUpiTransactions.map((transaction) => {
                const annotation = nonUpiAnnotations.get(transaction.id) || {};
                return (
                  <div key={transaction.id} className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="text-lg font-medium text-gray-900 mb-2">
                          {transaction.description}
                        </h3>
                        <div className="text-sm text-gray-600 mb-4 space-y-1">
                          <p><span className="font-medium">Amount:</span> ₹{transaction.amount.toFixed(2)} ({transaction.drCr})</p>
                          <p><span className="font-medium">Date:</span> {new Date(transaction.transactionDate).toLocaleDateString()}</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Intent Category
                            </label>
                            <select
                              value={annotation.intentCategory || ''}
                              onChange={(e) => handleNonUpiAnnotationChange(transaction.id, 'intentCategory', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 bg-white"
                            >
                              <option value="">Select category...</option>
                              {INTENT_CATEGORIES.map((category) => (
                                <option key={category} value={category}>
                                  {category}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Custom Narration (Optional)
                            </label>
                            <input
                              type="text"
                              value={annotation.customNarration || ''}
                              onChange={(e) => handleNonUpiAnnotationChange(transaction.id, 'customNarration', e.target.value)}
                              placeholder="Enter custom description..."
                              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {currentStep === 'export' && (
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center space-x-2">
                <Download className="h-5 w-5 text-blue-600" />
                <h2 className="text-lg font-medium text-gray-900">
                  Export Annotated CSV
                </h2>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                Download your annotated transactions for ITR filing
              </p>
            </div>
            <div className="p-6">
              <div className="bg-green-50 border border-green-200 rounded-lg p-6 mb-6">
                <h3 className="text-lg font-medium text-green-800 mb-2">
                  Ready for Export!
                </h3>
                <p className="text-green-700 mb-4">
                  Your transactions have been processed and are ready for download. 
                  The exported CSV will include an additional "Intent of Transaction" column.
                </p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <div className="font-medium text-green-800">Total Transactions</div>
                    <div className="text-green-700">{sessionData.transactions.length}</div>
                  </div>
                  <div>
                    <div className="font-medium text-green-800">UPI Transactions</div>
                    <div className="text-green-700">{sessionData.transactions.filter(t => t.isUPI).length}</div>
                  </div>
                  <div>
                    <div className="font-medium text-green-800">Annotated Entities</div>
                    <div className="text-green-700">{annotations.size}</div>
                  </div>
                  <div>
                    <div className="font-medium text-green-800">Non-UPI Transactions</div>
                    <div className="text-green-700">{nonUpiTransactions.length}</div>
                  </div>
                </div>
              </div>
              
              <button
                onClick={exportCSV}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-6 rounded-lg flex items-center justify-center space-x-2"
              >
                <Download className="h-5 w-5" />
                <span>Download Annotated CSV</span>
              </button>
            </div>
            <div className="px-6 py-4 bg-gray-50 flex justify-between">
              <button
                onClick={() => setCurrentStep('non-upi')}
                className="bg-gray-600 hover:bg-gray-700 text-white font-medium py-2 px-6 rounded-lg"
              >
                Back to Non-UPI
              </button>
              <button
                onClick={() => router.push('/')}
                className="bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-6 rounded-lg"
              >
                Start New Session
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
