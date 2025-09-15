import Papa from 'papaparse';

export interface CSVTransaction {
  'Sl. No.': string;
  'Transaction Date': string;
  'Value Date': string;
  'Description': string;
  'Chq / Ref No.': string;
  'Amount': string;
  'Dr / Cr': string;
  'Balance': string;
  'Dr / Cr_1': string;
}

export interface ProcessedTransaction {
  slNo: number;
  transactionDate: Date;
  valueDate: Date;
  description: string;
  chqRefNo: string;
  amount: number;
  drCr: string;
  balance: number;
  balanceDrCr: string;
  isUPI: boolean;
  extractedName?: string;
}

export function parseCSV(csvContent: string): Promise<CSVTransaction[]> {
  return new Promise((resolve, reject) => {
    Papa.parse(csvContent, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors.length > 0) {
          reject(new Error(`CSV parsing error: ${results.errors[0].message}`));
        } else {
          resolve(results.data as CSVTransaction[]);
        }
      },
      error: reject,
    });
  });
}

export function extractUPIName(description: string): string | null {
  // Match UPI pattern: UPI/NAME/number/additional_info
  const upiPattern = /^UPI\/([^\/]+)\//;
  const match = description.match(upiPattern);
  
  if (match && match[1]) {
    // Clean the name - remove extra spaces and standardize
    return match[1].trim().toUpperCase();
  }
  
  return null;
}

export function processTransaction(csvTransaction: CSVTransaction): ProcessedTransaction {
  const description = csvTransaction.Description;
  const isUPI = description.startsWith('UPI/');
  const extractedName = isUPI ? extractUPIName(description) : undefined;
  
  // Parse dates - assuming DD-MM-YYYY HH:mm:ss format
  const parseDate = (dateStr: string) => {
    const [datePart] = dateStr.split(' ');
    const [day, month, year] = datePart.split('-');
    return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  };

  // Clean amount - remove commas and quotes
  const cleanAmount = (amountStr: string) => {
    return parseFloat(amountStr.replace(/[",]/g, ''));
  };

  return {
    slNo: parseInt(csvTransaction['Sl. No.']),
    transactionDate: parseDate(csvTransaction['Transaction Date']),
    valueDate: parseDate(csvTransaction['Value Date']),
    description,
    chqRefNo: csvTransaction['Chq / Ref No.'] || '',
    amount: cleanAmount(csvTransaction.Amount),
    drCr: csvTransaction['Dr / Cr'],
    balance: cleanAmount(csvTransaction.Balance),
    balanceDrCr: csvTransaction['Dr / Cr_1'],
    isUPI,
    extractedName: extractedName || undefined,
  };
}

export function extractUniqueEntities(transactions: ProcessedTransaction[]): Map<string, number> {
  const entities = new Map<string, number>();
  
  transactions.forEach(transaction => {
    if (transaction.isUPI && transaction.extractedName) {
      const name = transaction.extractedName;
      entities.set(name, (entities.get(name) || 0) + 1);
    }
  });
  
  return entities;
}

export const INTENT_CATEGORIES = [
  'Payment to/from friend',
  'From father',
  'From mother',
  'Payment to/from vendor',
  'Salary/Income',
  'Internship stipend',
  'Investment',
  'Loan/EMI',
  'Utilities',
  'Food/Dining',
  'Transportation',
  'Shopping',
  'Healthcare',
  'Education',
  'Entertainment',
  'Other',
] as const;

export type IntentCategory = typeof INTENT_CATEGORIES[number];
