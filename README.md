# ITR Intent Annotator

A Next.js application to help annotate bank statement transactions for income tax return (ITR) filing in India.

## Features

- **CSV Upload**: Upload your bank statement CSV files
- **UPI Transaction Processing**: Automatically extracts unique names from UPI transactions
- **Intent Annotation**: Categorize transactions with predefined intent categories (direction auto-determined for all UPI transactions)
- **Custom Narration**: Add custom descriptions for specific transactions
- **CSV Export**: Download annotated transactions with "Intent of Transaction" column

## Intent Categories

All categories automatically detect direction (to/from) based on debit/credit for UPI transactions:

- Payment to/from friend
- From father
- From mother  
- Payment to/from vendor
- Salary/Income
- Internship stipend
- Investment
- Loan/EMI
- Utilities
- Food/Dining
- Transportation
- Shopping
- Healthcare
- Education
- Entertainment
- Other

**Example**: If you select "Food/Dining" for "JOHN DOE":
- Debit transaction → "Food/Dining to JOHN DOE"
- Credit transaction → "Food/Dining from JOHN DOE"

## CSV Format Requirements

Your CSV file should contain the following columns:
- Sl. No.
- Transaction Date
- Value Date
- Description
- Chq / Ref No.
- Amount
- Dr / Cr
- Balance
- Dr / Cr (for balance)

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up the database**:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```

4. **Open your browser** and navigate to `http://localhost:3000`

## How to Use

1. **Upload CSV**: Drop your bank statement CSV file or click to browse and select
2. **Annotate UPI Transactions**: Review unique UPI entities and assign intent categories
3. **Review Non-UPI Transactions**: Currently shows for review (manual annotation in future versions)
4. **Export**: Download the annotated CSV with the new "Intent of Transaction" column

## Technology Stack

- **Frontend**: Next.js 14 with TypeScript
- **Styling**: Tailwind CSS
- **Database**: SQLite with Prisma ORM
- **CSV Processing**: PapaParse
- **Icons**: Lucide React

## Database Schema

- **Session**: Tracks file upload sessions
- **Transaction**: Stores individual transaction records
- **UniqueEntity**: Tracks unique UPI transaction entities and their annotations

## Development

- **Database Studio**: `npm run db:studio`
- **Lint**: `npm run lint`
- **Build**: `npm run build`

## Notes

- UPI transactions are automatically processed to extract entity names
- Unannotated UPI transactions default to "Payment to/from vendor - {name}"
- Non-UPI transactions are currently labeled as "Unclassified"
- All data is stored locally in SQLite database