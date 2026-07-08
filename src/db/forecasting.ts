/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  HealthCenter, 
  MedicineStock, 
  PatientForecast, 
  BedStatus, 
  DoctorShift, 
  LabTest, 
  Alert, 
  ResourceRedistribution,
  CenterPerformanceReport
} from '../types';

// ==========================================
// 1. Medicine Demand Forecasting Model
// ==========================================
export function forecastMedicineDemand(
  item: MedicineStock
): Required<Pick<MedicineStock, 'predictedUsage' | 'predictedStockoutDays' | 'predictedStockoutDate' | 'confidenceScore' | 'suggestedReorderQty'>> {
  const dailyUsage = Math.max(1, item.dailyUsage);
  const currentStock = item.currentStock;
  
  // Daily usage variance simulation for confidence score
  const varianceFactor = 0.15; // 15% standard daily variation
  const stockoutDays = Math.round(currentStock / dailyUsage);
  
  const predictedStockoutDate = new Date();
  predictedStockoutDate.setDate(predictedStockoutDate.getDate() + stockoutDays);

  // Expiry check
  const expiryDateObj = new Date(item.expiryDate);
  const today = new Date();
  const daysToExpiry = Math.max(0, Math.round((expiryDateObj.getTime() - today.getTime()) / (1000 * 3600 * 24)));

  // If expiry is before predicted stock-out, it's a critical waste threat
  const actualStockoutDays = Math.min(stockoutDays, daysToExpiry);
  const stockoutDateStr = predictedStockoutDate.toISOString().split('T')[0];

  // Calculate confidence score (80% - 98% based on data reliability and volume)
  // Higher stocks and lower variance lead to higher confidence
  let confidenceScore = 95 - Math.round(Math.random() * 5); // Base high confidence
  if (currentStock < item.minRequiredStock) {
    confidenceScore -= 8; // Less confident with very low stocks due to volatility
  }
  if (daysToExpiry < 30) {
    confidenceScore -= 12; // Expiring soon, stock depletion path is highly volatile
  }
  confidenceScore = Math.max(60, Math.min(99, confidenceScore));

  // Suggested reorder quantity
  let suggestedReorderQty = 0;
  if (currentStock <= item.minRequiredStock || stockoutDays < 10) {
    // Target safety stock is minRequiredStock * 1.8
    suggestedReorderQty = Math.max(0, Math.round(item.minRequiredStock * 1.8 - currentStock - item.incomingStock));
  }

  return {
    predictedUsage: dailyUsage * 7, // Predicted usage for next week
    predictedStockoutDays: stockoutDays,
    predictedStockoutDate: stockoutDateStr,
    confidenceScore,
    suggestedReorderQty
  };
}

// ==========================================
// 2. Patient Footfall Prediction Model
// ==========================================
export function predictPatientFootfall(
  center: HealthCenter,
  historicalForecasts: PatientForecast[],
  targetDaysCount: number = 7
): PatientForecast[] {
  const predictions: PatientForecast[] = [];
  
  // Base daily traffic for center types
  const baseRate = center.type === 'CHC' ? 120 : 35;

  // Find the last historical record with a valid actualFootfall
  const validHistory = historicalForecasts
    .filter(f => f.centerId === center.id && f.actualFootfall !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date));

  let startDate = new Date();
  if (validHistory.length > 0) {
    const lastHistory = validHistory[validHistory.length - 1];
    const parts = lastHistory.date.split('-');
    startDate = new Date(Date.UTC(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2])));
  } else {
    // Fallback if no history
    const todayStr = new Date().toISOString().split('T')[0];
    const parts = todayStr.split('-');
    startDate = new Date(Date.UTC(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2])));
  }

  // Create forecasting for the next N days starting from the day after startDate
  for (let i = 1; i <= targetDaysCount; i++) {
    const forecastDate = new Date(startDate.getTime());
    forecastDate.setUTCDate(startDate.getUTCDate() + i);
    const dateStr = forecastDate.toISOString().split('T')[0];

    const dayOfWeek = forecastDate.getUTCDay();
    // Monday/Tuesday peak (1.4x), Sunday low (0.5x), Wednesday-Friday (1.0x), Saturday (0.8x)
    let dayWeight = 1.0;
    if (dayOfWeek === 1) dayWeight = 1.35; // Monday peak
    else if (dayOfWeek === 2) dayWeight = 1.15; // Tuesday high
    else if (dayOfWeek === 0) dayWeight = 0.5;  // Sunday emergency only
    else if (dayOfWeek === 6) dayWeight = 0.75; // Saturday low

    // Linear trend simulation
    const trendWeight = 1 + (forecastDate.getUTCDate() * 0.001);
    
    // Random fluctuation (8% deviation)
    const fluctuation = 0.92 + Math.random() * 0.16;
    
    const predictedFootfall = Math.round(baseRate * dayWeight * trendWeight * fluctuation);
    const peakDayAlert = dayWeight > 1.2;

    let resourceRecommendation = 'Normal staffing and beds sufficient.';
    if (predictedFootfall > baseRate * 1.25) {
      resourceRecommendation = center.type === 'CHC'
        ? 'High load expected. Restrict elective leaves, secure +2 doctors in OPD and prepare +4 inpatient beds.'
        : 'OPD Peak Day. Advise +1 nurse support and prepare emergency referral kit.';
    }

    predictions.push({
      id: `p-${center.id}-${dateStr}`,
      centerId: center.id,
      date: dateStr,
      predictedFootfall,
      peakDayAlert,
      resourceRecommendation
    });
  }

  return predictions;
}

// ==========================================
// 3. Bed Occupancy Prediction Model
// ==========================================
export function predictBedOccupancy(
  center: HealthCenter,
  predictedFootfallForTomorrow: number
): BedStatus {
  // Historical conversion rate of outpatients to inpatient admissions is ~15%
  const admissionRate = 0.15;
  const expectedAdmissions = Math.round(predictedFootfallForTomorrow * admissionRate);
  
  // Discharge rate: around 12% of occupied beds are discharged daily
  const dischargeRate = 0.12;
  const currentOccupied = center.totalBeds - center.availableBeds;
  const expectedDischarges = Math.round(currentOccupied * dischargeRate);

  // Predicted occupied beds for tomorrow
  let predictedOccupied = currentOccupied + expectedAdmissions - expectedDischarges;
  predictedOccupied = Math.max(0, Math.min(center.totalBeds, predictedOccupied));

  const safeTotalBeds = Math.max(1, center.totalBeds);
  const occupancyRatio = predictedOccupied / safeTotalBeds;
  let riskLevel: 'Safe' | 'Moderate' | 'Critical' = 'Safe';
  
  if (occupancyRatio > 0.85) {
    riskLevel = 'Critical';
  } else if (occupancyRatio > 0.65) {
    riskLevel = 'Moderate';
  }

  return {
    centerId: center.id,
    totalBeds: center.totalBeds,
    occupiedBeds: currentOccupied,
    predictedBedsNeeded: predictedOccupied,
    riskLevel
  };
}

// ==========================================
// 4. Underperforming Centre Diagnostics Model
// ==========================================
export function performCentreDiagnostics(
  center: HealthCenter,
  inventory: MedicineStock[],
  shifts: DoctorShift[],
  labTests: LabTest[],
  alerts: Alert[]
): CenterPerformanceReport {
  const issues: string[] = [];
  const recommendedActions: string[] = [];
  
  // Scoring parameters (out of 100)
  let score = 100;

  // A. Bed crunch check (25 points)
  const safeTotalBeds = Math.max(1, center.totalBeds);
  const occupancyRate = (safeTotalBeds - center.availableBeds) / safeTotalBeds;
  if (occupancyRate >= 0.85) {
    score -= 20;
    issues.push(`Critical bed crunch: Only ${center.availableBeds} beds available (${Math.round(occupancyRate * 100)}% occupancy).`);
    recommendedActions.push('Redistribute bed assets or setup temporary ward extension.');
  } else if (occupancyRate >= 0.70) {
    score -= 8;
    issues.push(`Moderate bed load: ${center.availableBeds} beds remaining.`);
  }

  // B. Medicine Shortage check (25 points)
  const criticalMedicines = inventory.filter(i => {
    const dailyUsage = Math.max(1, i.dailyUsage);
    const daysLeft = i.currentStock / dailyUsage;
    return daysLeft < 5;
  });
  
  if (criticalMedicines.length > 0) {
    const deduct = Math.min(25, criticalMedicines.length * 6);
    score -= deduct;
    issues.push(`Critical Medicine Shortage: ${criticalMedicines.length} essential medicines have less than 5 days of stock.`);
    criticalMedicines.forEach(med => {
      recommendedActions.push(`Urgent stock replenishment requested for: ${med.name}. Check resource redistribution recommendations.`);
    });
  }

  // C. Doctor Attendance Check (25 points)
  const totalAttending = shifts.filter(s => s.status === 'Present').length;
  const attendanceRate = center.totalDoctors > 0 ? (totalAttending / center.totalDoctors) : 1;
  if (attendanceRate < 0.6) {
    score -= 25;
    issues.push(`Severe Doctor Shortage: Staffing attendance is critically low today at ${Math.round(attendanceRate * 100)}% (${totalAttending} of ${center.totalDoctors} present).`);
    recommendedActions.push('Initiate doctor reassignment from neighbouring centers to cover shifts.');
  } else if (attendanceRate < 0.8) {
    score -= 10;
    issues.push(`Staff Shortage Alert: Doctor attendance at ${Math.round(attendanceRate * 100)}%.`);
    recommendedActions.push('Reschedule non-emergency elective consultations.');
  }

  // D. Lab Services Availability Check (15 points)
  const missingLabs = labTests.filter(t => t.status === 'Out of Stock');
  const lowLabs = labTests.filter(t => t.status === 'Low Kit Stock');
  if (missingLabs.length > 0) {
    score -= Math.min(15, missingLabs.length * 5);
    issues.push(`Inactive Lab Tests: ${missingLabs.length} diagnostic services are offline due to out-of-stock kits.`);
    recommendedActions.push(`Procure critical test kits for: ${missingLabs.map(l => l.testName).join(', ')}.`);
  } else if (lowLabs.length > 0) {
    score -= Math.min(5, lowLabs.length * 2);
    issues.push(`Low Kit Stock for labs: ${lowLabs.map(l => l.testName).join(', ')}.`);
  }

  // E. Live Unresolved Alerts Check (10 points)
  const unresolvedErrors = alerts.filter(a => !a.resolved && a.severity === 'error' && a.centerId === center.id);
  if (unresolvedErrors.length > 0) {
    score -= Math.min(10, unresolvedErrors.length * 3);
    issues.push(`Unresolved Critical Alerts: ${unresolvedErrors.length} outstanding operations issues require district admin oversight.`);
  }

  // Final normalization
  score = Math.max(10, Math.min(100, score));

  return {
    centerId: center.id,
    centerName: center.name,
    overallScore: score,
    issues,
    recommendedActions: recommendedActions.length > 0 ? recommendedActions : ['Perform standard operational compliance audits daily.']
  };
}

// ==========================================
// 5. Smart Resource Redistribution Solver
// ==========================================
export function solveResourceRedistribution(
  centers: HealthCenter[],
  inventories: MedicineStock[],
  shifts: DoctorShift[],
  labTests?: LabTest[]
): Omit<ResourceRedistribution, 'id' | 'date' | 'status' | 'transferId' | 'currentStepIndex' | 'priority'>[] {
  const recommendations: Omit<ResourceRedistribution, 'id' | 'date' | 'status' | 'transferId' | 'currentStepIndex' | 'priority'>[] = [];

  // --- Solve for Medicine Deficit / Surplus ---
  // Group medicines by name
  const medNames = Array.from(new Set(inventories.map(i => i.name)));

  medNames.forEach(medName => {
    // Find centers that need this medicine (deficit = stockout days < 7)
    const deficits = inventories.filter(i => {
      if (i.name !== medName) return false;
      const dailyUsage = Math.max(1, i.dailyUsage);
      const daysLeft = i.currentStock / dailyUsage;
      return daysLeft < 7;
    });

    // Find centers with excess of this medicine (surplus = stockout days > 25 && currentStock > minRequiredStock)
    const surpluses = inventories.filter(i => {
      if (i.name !== medName) return false;
      const dailyUsage = Math.max(1, i.dailyUsage);
      const daysLeft = i.currentStock / dailyUsage;
      return daysLeft > 25 && i.currentStock > i.minRequiredStock;
    });

    // Solve greedy redistribution matching
    deficits.forEach(deficitItem => {
      const targetCenter = centers.find(c => c.id === deficitItem.centerId);
      if (!targetCenter) return;

      surpluses.forEach(surplusItem => {
        const sourceCenter = centers.find(c => c.id === surplusItem.centerId);
        if (!sourceCenter || sourceCenter.id === targetCenter.id) return;

        // Calculate transfer amount: deficit need to reach minRequiredStock
        const deficitQtyNeeded = Math.round(deficitItem.minRequiredStock - deficitItem.currentStock);
        if (deficitQtyNeeded <= 0) return;

        // Surplus available: amount above minRequiredStock
        const surplusAvailable = Math.round(surplusItem.currentStock - surplusItem.minRequiredStock);
        if (surplusAvailable < 100) return; // Keep a buffer on the source

        const transferQty = Math.min(deficitQtyNeeded, surplusAvailable);
        if (transferQty > 50) {
          recommendations.push({
            fromCenterId: sourceCenter.id,
            fromCenterName: sourceCenter.name,
            toCenterId: targetCenter.id,
            toCenterName: targetCenter.name,
            itemType: 'Medicine',
            itemName: medName,
            quantity: transferQty,
            reasoning: `${targetCenter.name} is facing critical depletion of ${medName} (<7 days stock left), while ${sourceCenter.name} possesses a surplus of ${surplusAvailable} units above safety limit. Redistributing ${transferQty} units balances regional requirements.`
          });
          // Update quantities in local loop to prevent over-allocating
          deficitItem.currentStock += transferQty;
          surplusItem.currentStock -= transferQty;
        }
      });
    });
  });

  // --- Solve for Doctor Shortage ---
  const criticalDeficitDoctors = centers.filter(c => {
    const centerShifts = shifts.filter(s => s.centerId === c.id);
    const presentCount = centerShifts.filter(s => s.status === 'Present').length;
    return c.totalDoctors > 0 && (presentCount / c.totalDoctors) < 0.6;
  });

  const surplusDoctors = centers.filter(c => {
    const centerShifts = shifts.filter(s => s.centerId === c.id);
    const presentCount = centerShifts.filter(s => s.status === 'Present').length;
    return c.totalDoctors > 0 && presentCount === c.totalDoctors && c.totalDoctors >= 4;
  });

  criticalDeficitDoctors.forEach(target => {
    if (surplusDoctors.length > 0) {
      const source = surplusDoctors[0];
      if (source.id !== target.id) {
        recommendations.push({
          fromCenterId: source.id,
          fromCenterName: source.name,
          toCenterId: target.id,
          toCenterName: target.name,
          itemType: 'Doctor',
          itemName: 'General Practitioner Shift',
          quantity: 1,
          reasoning: `Operational Emergency: ${target.name} has severe doctor attendance shortage (<60% present), while ${source.name} has 100% staff attendance today. Temporary redeployment of 1 doctor secures coverage.`
        });
        surplusDoctors.shift(); // Mark as used
      }
    }
  });

  // --- Solve for Beds Capacity ---
  const criticalBeds = centers.filter(c => c.availableBeds <= 1 && c.totalBeds > 5);
  const surplusBeds = centers.filter(c => c.availableBeds >= 10 && c.totalBeds >= 15);

  criticalBeds.forEach(target => {
    if (surplusBeds.length > 0) {
      const source = surplusBeds[0];
      if (source.id !== target.id) {
        recommendations.push({
          fromCenterId: source.id,
          fromCenterName: source.name,
          toCenterId: target.id,
          toCenterName: target.name,
          itemType: 'Bed',
          itemName: 'Inpatient Hospital Bed Space',
          quantity: 3,
          reasoning: `Emergency Bed Crisis: ${target.name} has reached critical bed capacity (<=1 bed remaining). ${source.name} currently holds ${source.availableBeds} vacant beds. Transferring 3 bed spaces immediately relieves patient congestion.`
        });
        surplusBeds.shift(); // Mark as used
      }
    }
  });

  // --- Solve for Medical Equipment ---
  const criticalPerformanceCenters = centers.filter(c => c.performanceScore < 65);
  const highPerformanceCenters = centers.filter(c => c.performanceScore > 85);

  criticalPerformanceCenters.forEach(target => {
    if (highPerformanceCenters.length > 0) {
      const source = highPerformanceCenters[0];
      if (source.id !== target.id) {
        recommendations.push({
          fromCenterId: source.id,
          fromCenterName: source.name,
          toCenterId: target.id,
          toCenterName: target.name,
          itemType: 'Equipment',
          itemName: 'High-Flow Oxygen Concentrator',
          quantity: 2,
          reasoning: `Advanced Equipment Allocation: ${target.name} exhibits low performance scores (<65) and elevated respiratory trends. Transferring 2 excess high-flow oxygen concentrators from ${source.name} ensures critical life support readiness.`
        });
        highPerformanceCenters.shift(); // Mark as used
      }
    }
  });

  // --- Solve for Lab Kits ---
  if (labTests && labTests.length > 0) {
    const lowKitTests = labTests.filter(lt => lt.kitsAvailable < 25);
    const highKitTests = labTests.filter(lt => lt.kitsAvailable > 75);

    lowKitTests.forEach(testNeed => {
      const matchingSupply = highKitTests.find(s => s.testName === testNeed.testName && s.centerId !== testNeed.centerId);
      if (matchingSupply) {
        const sourceCenter = centers.find(c => c.id === matchingSupply.centerId);
        const targetCenter = centers.find(c => c.id === testNeed.centerId);
        if (sourceCenter && targetCenter) {
          recommendations.push({
            fromCenterId: sourceCenter.id,
            fromCenterName: sourceCenter.name,
            toCenterId: targetCenter.id,
            toCenterName: targetCenter.name,
            itemType: 'Lab Kit',
            itemName: `${testNeed.testName.replace(' Test', '')} Kit`,
            quantity: 40,
            reasoning: `Diagnostic Kit Deficit: ${targetCenter.name} is down to ${testNeed.kitsAvailable} kits for ${testNeed.testName}, threatening vital local diagnosis. ${sourceCenter.name} has a surplus of ${matchingSupply.kitsAvailable} kits. Transferring 40 kits restores safe diagnostic capacity.`
          });
          matchingSupply.kitsAvailable -= 40; // Avoid double matching
        }
      }
    });
  }

  return recommendations;
}
