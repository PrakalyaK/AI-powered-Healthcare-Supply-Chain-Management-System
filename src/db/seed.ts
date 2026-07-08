import { db } from './index.ts';
import * as schema from './schema.ts';
import { eq } from 'drizzle-orm';

const DEFAULT_USERS = [
  { id: 'u1', username: 'district_admin', name: 'Dr. Rajesh Kumar', email: 'admin@district.gov.in', role: 'District Admin' },
  { id: 'u2', username: 'phc_alandur', name: 'Dr. Anjali Sharma', email: 'alandur@phc.gov.in', role: 'PHC Admin', centerId: 'c1' },
  { id: 'u3', username: 'chc_tambaram', name: 'Dr. S. Ramakrishnan', email: 'tambaram@chc.gov.in', role: 'CHC Admin', centerId: 'c4' }
];

const DEFAULT_CENTERS = [
  { id: 'c1', name: 'PHC Alandur', type: 'PHC', district: 'District Central', totalBeds: 10, availableBeds: 3, totalDoctors: 4, attendingDoctors: 3, performanceScore: 78, address: 'PHC Road, Alandur, Chennai' },
  { id: 'c2', name: 'PHC Kovilpatti', type: 'PHC', district: 'District Central', totalBeds: 12, availableBeds: 1, totalDoctors: 5, attendingDoctors: 2, performanceScore: 62, address: 'Main Bazar, Kovilpatti' },
  { id: 'c3', name: 'PHC Madipakkam', type: 'PHC', district: 'District Central', totalBeds: 15, availableBeds: 12, totalDoctors: 6, attendingDoctors: 6, performanceScore: 91, address: 'Lakeview Road, Madipakkam' },
  { id: 'c4', name: 'CHC Tambaram', type: 'CHC', district: 'District Central', totalBeds: 40, availableBeds: 15, totalDoctors: 12, attendingDoctors: 11, performanceScore: 84, address: 'GST Road, Tambaram, Chennai' },
  { id: 'c5', name: 'CHC Chengalpattu', type: 'CHC', district: 'District Central', totalBeds: 50, availableBeds: 5, totalDoctors: 15, attendingDoctors: 10, performanceScore: 59, address: 'Station Road, Chengalpattu' },
  { id: 'c6', name: 'PHC Sholinganallur', type: 'PHC', district: 'District Central', totalBeds: 18, availableBeds: 8, totalDoctors: 6, attendingDoctors: 5, performanceScore: 76, address: 'OMR Road, Sholinganallur' }
];

const generateSeedInventory = () => {
  const medicines = [
    { name: 'Paracetamol 500mg', category: 'Analgesics / Antipyretics', min: 1000, usage: 120 },
    { name: 'Amoxicillin 500mg', category: 'Antibiotics', min: 500, usage: 45 },
    { name: 'Metformin 500mg', category: 'Anti-diabetics', min: 800, usage: 85 },
    { name: 'Atorvastatin 10mg', category: 'Cardiovascular', min: 600, usage: 40 },
    { name: 'Ibuprofen 400mg', category: 'NSAIDs', min: 700, usage: 60 },
    { name: 'Oral Rehydration Salts (ORS)', category: 'Rehydration', min: 300, usage: 55 },
    { name: 'Cetirizine 10mg', category: 'Antihistamines', min: 400, usage: 30 },
    { name: 'Amlodipine 5mg', category: 'Cardiovascular', min: 600, usage: 50 }
  ];

  const stocks: any[] = [];
  let idCounter = 1;

  DEFAULT_CENTERS.forEach(center => {
    medicines.forEach(med => {
      let stockFactor = 1.0;
      if (center.id === 'c5') stockFactor = 0.3;
      if (center.id === 'c2') stockFactor = 0.4;
      if (center.id === 'c3') stockFactor = 1.6;

      const currentStock = Math.round(med.min * stockFactor * (0.8 + Math.random() * 0.4));
      const incomingStock = Math.random() > 0.5 ? Math.round(med.min * 0.5) : 0;
      const dailyUsage = Math.round(med.usage * (0.8 + Math.random() * 0.4));

      const expiryMonths = [3, 6, 12, 18, 24];
      const selectedMonths = expiryMonths[Math.floor(Math.random() * expiryMonths.length)];
      const expiryDate = new Date();
      expiryDate.setMonth(expiryDate.getMonth() + selectedMonths);

      stocks.push({
        id: `m${idCounter++}`,
        centerId: center.id,
        name: med.name,
        category: med.category,
        currentStock,
        incomingStock,
        dailyUsage,
        expiryDate: expiryDate.toISOString().split('T')[0],
        minRequiredStock: med.min
      });
    });
  });

  return stocks;
};

const generateSeedPatientForecasts = () => {
  const forecasts: any[] = [];
  let idCounter = 1;

  const dates: string[] = [];
  for (let i = -14; i <= 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    dates.push(d.toISOString().split('T')[0]);
  }

  DEFAULT_CENTERS.forEach(center => {
    const baseFootfall = center.type === 'CHC' ? 120 : 35;
    
    dates.forEach(dateStr => {
      const d = new Date(dateStr);
      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
      const isHistorical = d < new Date(new Date().toISOString().split('T')[0]);

      const dayFactor = d.getDay() === 1 ? 1.4 : isWeekend ? 0.6 : 1.0;
      const randomNoise = 0.85 + Math.random() * 0.3;
      
      const footfall = Math.round(baseFootfall * dayFactor * randomNoise);

      forecasts.push({
        id: `f${idCounter++}`,
        centerId: center.id,
        date: dateStr,
        actualFootfall: isHistorical ? footfall : null,
        predictedFootfall: footfall + (isHistorical ? 0 : Math.round((Math.random() - 0.5) * 5)),
        peakDayAlert: dayFactor > 1.3,
        resourceRecommendation: dayFactor > 1.3 
          ? 'Add +1 doctor for morning peak and prepare +3 inpatient beds.' 
          : 'Standard staffing sufficient.'
      });
    });
  });

  return forecasts;
};

const generateSeedDoctorShifts = () => {
  const shifts: any[] = [];
  let idCounter = 1;

  const doctorNames = [
    { name: 'Dr. Ramesh Babu', spec: 'General Medicine' },
    { name: 'Dr. Priya Mani', spec: 'Pediatrics' },
    { name: 'Dr. K. Srinivasan', spec: 'Gynecology' },
    { name: 'Dr. Sneha Paul', spec: 'General Medicine' },
    { name: 'Dr. Amit Trivedi', spec: 'Orthopedics' },
    { name: 'Dr. Kavitha Selvam', spec: 'Pediatrics' },
    { name: 'Dr. S. Alphonse', spec: 'Cardiology' },
    { name: 'Dr. Divya Iyer', spec: 'General Medicine' }
  ];

  const shiftTimes: ('Morning' | 'Evening' | 'Night')[] = ['Morning', 'Evening', 'Night'];

  DEFAULT_CENTERS.forEach(center => {
    const numDoctors = center.totalDoctors;
    for (let i = 0; i < numDoctors; i++) {
      const doc = doctorNames[i % doctorNames.length];
      const statusSeed = Math.random();
      const status = statusSeed > 0.9 ? 'On Leave' : statusSeed > 0.75 ? 'On Call' : 'Present';

      shifts.push({
        id: `ds${idCounter++}`,
        centerId: center.id,
        doctorName: `${doc.name} (${center.name.split(' ')[1]} Branch)`,
        specialty: doc.spec,
        status,
        shift: shiftTimes[i % shiftTimes.length],
        date: new Date().toISOString().split('T')[0]
      });
    }
  });

  return shifts;
};

const generateSeedLabTests = () => {
  const tests = [
    { name: 'Complete Blood Count (CBC)', cat: 'Hematology', baseRuns: 45 },
    { name: 'Blood Glucose Test', cat: 'Biochemistry', baseRuns: 80 },
    { name: 'Widal Test (Typhoid)', cat: 'Serology', baseRuns: 15 },
    { name: 'Malaria Smear', cat: 'Microbiology', baseRuns: 10 },
    { name: 'Lipid Profile', cat: 'Biochemistry', baseRuns: 20 },
    { name: 'Urine Routine Analysis', cat: 'Clinical Pathology', baseRuns: 30 }
  ];

  const labTests: any[] = [];
  let idCounter = 1;

  DEFAULT_CENTERS.forEach(center => {
    tests.forEach(test => {
      let status: 'Available' | 'Low Kit Stock' | 'Out of Stock' = 'Available';
      let kitsAvailable = Math.round(50 + Math.random() * 100);

      if (center.id === 'c5' && Math.random() > 0.5) {
        status = 'Out of Stock';
        kitsAvailable = 0;
      } else if (center.id === 'c2' && Math.random() > 0.4) {
        status = 'Low Kit Stock';
        kitsAvailable = Math.round(3 + Math.random() * 8);
      }

      labTests.push({
        id: `lt${idCounter++}`,
        centerId: center.id,
        testName: test.name,
        category: test.cat,
        status,
        testsRunCount: Math.round(test.baseRuns * (0.7 + Math.random() * 0.6)),
        kitsAvailable
      });
    });
  });

  return labTests;
};

const generateInitialAlerts = () => {
  return [
    {
      id: 'a1',
      centerId: 'c5',
      centerName: 'CHC Chengalpattu',
      type: 'Bed Crunch',
      message: 'Critical bed shortage: 45 of 50 beds occupied (90% capacity). Safe limit threshold exceeded.',
      severity: 'error',
      date: new Date().toISOString().split('T')[0],
      resolved: false
    },
    {
      id: 'a2',
      centerId: 'c2',
      centerName: 'PHC Kovilpatti',
      type: 'Medicine Stock-Out',
      message: 'Amoxicillin 500mg is expected to stock out in 2 days. Daily usage is exceeding normal supply.',
      severity: 'warning',
      date: new Date().toISOString().split('T')[0],
      resolved: false
    },
    {
      id: 'a3',
      centerId: 'c5',
      centerName: 'CHC Chengalpattu',
      type: 'Doctor Shortage',
      message: 'Shortage of Doctors today: 5 on leave, leaving GST shifts understaffed.',
      severity: 'error',
      date: new Date().toISOString().split('T')[0],
      resolved: false
    }
  ];
};

const generateInitialRedistributions = () => {
  const today = new Date().toISOString().split('T')[0];
  return [
    {
      id: 'r1',
      transferId: 'TR-2026-001',
      fromCenterId: 'c3',
      fromCenterName: 'PHC Madipakkam',
      toCenterId: 'c5',
      toCenterName: 'CHC Chengalpattu',
      itemType: 'Medicine',
      itemName: 'Metformin 500mg',
      quantity: 500,
      reasoning: 'CHC Chengalpattu is facing Metformin critical supply depletion (<4 days stock), while PHC Madipakkam possesses significant surplus (>45 days stock). Redistributing excess matches optimal balance.',
      date: today,
      status: 'Pending',
      currentStepIndex: 0,
      priority: 'High'
    },
    {
      id: 'r2',
      transferId: 'TR-2026-002',
      fromCenterId: 'c3',
      fromCenterName: 'PHC Madipakkam',
      toCenterId: 'c2',
      toCenterName: 'PHC Kovilpatti',
      itemType: 'Doctor',
      itemName: 'General Medicine Doctor',
      quantity: 1,
      reasoning: 'PHC Kovilpatti is down to only 2 present doctors today with high patient loads, while PHC Madipakkam has fully staffed shifts with lower footfall forecast.',
      date: today,
      status: 'Pending',
      currentStepIndex: 0,
      priority: 'Critical'
    },
    {
      id: 'r3',
      transferId: 'TR-2026-003',
      fromCenterId: 'c4',
      fromCenterName: 'CHC Tambaram',
      toCenterId: 'c1',
      toCenterName: 'PHC Alandur',
      itemType: 'Medicine',
      itemName: 'Paracetamol 500mg',
      quantity: 1000,
      reasoning: 'Proactive stock replenishment to prevent impending stockout due to flu season spike.',
      date: today,
      status: 'In Transit',
      currentStepIndex: 4,
      vehicleName: 'TRK-TN-19-A-8842',
      driverName: 'S. Kumaran',
      estimatedArrival: 'In 18 mins',
      priority: 'Medium'
    },
    {
      id: 'r4',
      transferId: 'TR-2026-004',
      fromCenterId: 'c1',
      fromCenterName: 'PHC Alandur',
      toCenterId: 'c4',
      toCenterName: 'CHC Tambaram',
      itemType: 'Bed',
      itemName: 'Emergency Ward Bed Space',
      quantity: 1,
      reasoning: 'Patient transfer to higher-tier CHC due to intensive care unit requirements and bed saturation.',
      date: today,
      status: 'Admitted',
      currentStepIndex: 5,
      vehicleName: 'AMB-TN-01-2045',
      driverName: 'M. Selvam',
      estimatedArrival: 'Arrived',
      priority: 'Critical'
    }
  ];
};

export async function seed() {
  console.log('[SEED] Checking database state...');
  const centerRecords = await db.select().from(schema.centers);
  if (centerRecords.length > 0) {
    console.log('[SEED] Database already contains data. Skipping seed process.');
    return;
  }

  console.log('[SEED] Seeding health centers...');
  await db.insert(schema.centers).values(DEFAULT_CENTERS);

  console.log('[SEED] Seeding users...');
  await db.insert(schema.users).values(DEFAULT_USERS);

  console.log('[SEED] Seeding inventory...');
  await db.insert(schema.inventory).values(generateSeedInventory());

  console.log('[SEED] Seeding patient forecasts...');
  await db.insert(schema.patientForecasts).values(generateSeedPatientForecasts());

  console.log('[SEED] Seeding doctor shifts...');
  await db.insert(schema.doctorShifts).values(generateSeedDoctorShifts());

  console.log('[SEED] Seeding lab tests...');
  await db.insert(schema.labTests).values(generateSeedLabTests());

  console.log('[SEED] Seeding alerts...');
  await db.insert(schema.alerts).values(generateInitialAlerts());

  console.log('[SEED] Seeding resource redistributions...');
  await db.insert(schema.redistributions).values(generateInitialRedistributions());

  console.log('[SEED] Database seeded successfully!');
}

if (process.argv[1]?.includes('seed.ts')) {
  seed().then(() => process.exit(0)).catch((err) => {
    console.error('[SEED] Seeding failed:', err);
    process.exit(1);
  });
}
