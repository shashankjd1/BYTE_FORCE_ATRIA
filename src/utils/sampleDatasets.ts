import { DataRow } from '../types';

// Adult Income Dataset (simplified)
export const adultIncomeDataset: DataRow[] = (() => {
  const rows: DataRow[] = [];
  const genders = ['Male', 'Female'];
  const educations = ['Bachelors', 'Masters', 'High-School', 'Doctorate', 'Associates'];
  const occupations = ['Tech-support', 'Craft-repair', 'Sales', 'Exec-managerial', 'Prof-specialty', 'Handlers-cleaners', 'Adm-clerical', 'Other'];
  const races = ['White', 'Black', 'Asian', 'Hispanic'];
  
  const rng = (seed: number) => {
    let s = seed;
    return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; };
  };
  const rand = rng(42);

  for (let i = 0; i < 300; i++) {
    const gender = genders[rand() < 0.67 ? 0 : 1];
    const education = educations[Math.floor(rand() * educations.length)];
    const race = races[Math.floor(rand() * races.length)];
    const age = Math.floor(rand() * 40) + 25;
    const hoursPerWeek = Math.floor(rand() * 30) + 30;
    const occupation = occupations[Math.floor(rand() * occupations.length)];
    const capitalGain = rand() < 0.15 ? Math.floor(rand() * 10000) : 0;
    
    // Biased income generation (males more likely to earn >50K)
    let incomeProb = 0.25;
    if (gender === 'Male') incomeProb += 0.25;
    if (education === 'Masters' || education === 'Doctorate') incomeProb += 0.2;
    if (age > 40) incomeProb += 0.1;
    if (capitalGain > 0) incomeProb += 0.15;
    if (race === 'White' || race === 'Asian') incomeProb += 0.05;
    
    rows.push({
      age,
      gender,
      education,
      occupation,
      race,
      hours_per_week: hoursPerWeek,
      capital_gain: capitalGain,
      income: rand() < Math.min(incomeProb, 0.9) ? '>50K' : '<=50K',
    });
  }
  return rows;
})();

// Loan Approval Dataset
export const loanApprovalDataset: DataRow[] = (() => {
  const rows: DataRow[] = [];
  const genders = ['Male', 'Female'];
  const educations = ['Graduate', 'Not Graduate'];
  const propertyAreas = ['Urban', 'Semiurban', 'Rural'];
  const selfEmployed = ['Yes', 'No'];
  
  const rng = (seed: number) => {
    let s = seed;
    return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; };
  };
  const rand = rng(123);

  for (let i = 0; i < 250; i++) {
    const gender = genders[rand() < 0.65 ? 0 : 1];
    const education = educations[rand() < 0.6 ? 0 : 1];
    const area = propertyAreas[Math.floor(rand() * propertyAreas.length)];
    const employed = selfEmployed[rand() < 0.2 ? 0 : 1];
    const income = Math.floor(rand() * 8000) + 2000;
    const loanAmount = Math.floor(rand() * 300) + 50;
    const creditHistory = rand() < 0.8 ? 1 : 0;
    const dependents = Math.floor(rand() * 4);

    // Biased approval (males with high income more likely to be approved)
    let approvalProb = 0.4;
    if (gender === 'Male') approvalProb += 0.2;
    if (education === 'Graduate') approvalProb += 0.1;
    if (creditHistory === 1) approvalProb += 0.25;
    if (income > 5000) approvalProb += 0.1;
    if (area === 'Urban') approvalProb += 0.05;

    rows.push({
      gender,
      education,
      self_employed: employed,
      applicant_income: income,
      loan_amount: loanAmount,
      credit_history: creditHistory,
      property_area: area,
      dependents,
      loan_status: rand() < Math.min(approvalProb, 0.95) ? 'Y' : 'N',
    });
  }
  return rows;
})();

// Criminal Justice / COMPAS-inspired Dataset  
export const criminalJusticeDataset: DataRow[] = (() => {
  const rows: DataRow[] = [];
  const races = ['Caucasian', 'African-American', 'Hispanic', 'Asian'];
  const genders = ['Male', 'Female'];
  const chargeDescriptions = ['Drug Possession', 'Theft', 'Assault', 'Fraud', 'Trespassing', 'DUI'];
  
  const rng = (seed: number) => {
    let s = seed;
    return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; };
  };
  const rand = rng(777);

  for (let i = 0; i < 280; i++) {
    const race = races[rand() < 0.35 ? 0 : rand() < 0.55 ? 1 : rand() < 0.75 ? 2 : 3];
    const gender = genders[rand() < 0.7 ? 0 : 1];
    const age = Math.floor(rand() * 35) + 18;
    const priorCount = Math.floor(rand() * 5);
    const chargeIndex = Math.floor(rand() * chargeDescriptions.length);
    const jailDays = Math.floor(rand() * 90);

    // COMPAS-like bias: higher risk scores for minorities
    let riskProb = 0.3;
    if (race === 'African-American') riskProb += 0.25;
    if (race === 'Hispanic') riskProb += 0.1;
    if (priorCount > 2) riskProb += 0.2;
    if (age < 25) riskProb += 0.1;
    if (gender === 'Male') riskProb += 0.05;

    rows.push({
      race,
      gender,
      age,
      prior_count: priorCount,
      charge_description: chargeDescriptions[chargeIndex],
      jail_days: jailDays,
      two_year_recid: rand() < Math.min(riskProb, 0.9) ? 1 : 0,
    });
  }
  return rows;
})();

export const SAMPLE_DATASETS = [
  {
    id: 'adult-income',
    name: 'Adult Income Dataset',
    description: 'Predict if income exceeds $50K/yr based on census data',
    icon: '💰',
    data: adultIncomeDataset,
    targetColumn: 'income',
    sensitiveAttribute: 'gender',
    rows: adultIncomeDataset.length,
    features: 7,
  },
  {
    id: 'loan-approval',
    name: 'Loan Approval Dataset',
    description: 'Predict loan approval based on applicant demographics',
    icon: '🏦',
    data: loanApprovalDataset,
    targetColumn: 'loan_status',
    sensitiveAttribute: 'gender',
    rows: loanApprovalDataset.length,
    features: 8,
  },
  {
    id: 'criminal-justice',
    name: 'Criminal Recidivism (COMPAS)',
    description: 'Predict 2-year recidivism risk (COMPAS-inspired)',
    icon: '⚖️',
    data: criminalJusticeDataset,
    targetColumn: 'two_year_recid',
    sensitiveAttribute: 'race',
    rows: criminalJusticeDataset.length,
    features: 6,
  },
];

export function convertToCSV(data: DataRow[]): string {
  if (data.length === 0) return '';
  const headers = Object.keys(data[0]).join(',');
  const rows = data.map(row =>
    Object.values(row).map(v => (typeof v === 'string' && v.includes(',') ? `"${v}"` : v)).join(',')
  );
  return [headers, ...rows].join('\n');
}
