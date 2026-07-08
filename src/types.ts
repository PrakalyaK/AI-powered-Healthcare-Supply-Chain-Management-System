/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface HealthCenter {
  id: string;
  name: string;
  type: 'PHC' | 'CHC';
  district: string;
  totalBeds: number;
  availableBeds: number;
  totalDoctors: number;
  attendingDoctors: number; // For attendance tracking
  performanceScore: number; // Out of 100
  address: string;
}

export interface MedicineStock {
  id: string;
  centerId: string;
  name: string;
  category: string;
  currentStock: number;
  incomingStock: number;
  dailyUsage: number;
  expiryDate: string;
  minRequiredStock: number;
  // Forecasting data
  predictedUsage?: number;
  predictedStockoutDays?: number;
  predictedStockoutDate?: string;
  confidenceScore?: number;
  suggestedReorderQty?: number;
}

export interface PatientForecast {
  id: string;
  centerId: string;
  date: string;
  actualFootfall?: number;
  predictedFootfall: number;
  peakDayAlert: boolean;
  resourceRecommendation: string;
}

export interface BedStatus {
  centerId: string;
  totalBeds: number;
  occupiedBeds: number;
  predictedBedsNeeded: number; // Forecast for tomorrow/week
  riskLevel: 'Safe' | 'Moderate' | 'Critical';
}

export interface DoctorShift {
  id: string;
  centerId: string;
  doctorName: string;
  specialty: string;
  status: 'Present' | 'On Leave' | 'On Call';
  shift: 'Morning' | 'Evening' | 'Night';
  date: string;
}

export interface LabTest {
  id: string;
  centerId: string;
  testName: string;
  category: string;
  status: 'Available' | 'Low Kit Stock' | 'Out of Stock';
  testsRunCount: number;
  kitsAvailable: number;
}

export interface Alert {
  id: string;
  centerId: string;
  centerName: string;
  type: 'Medicine Stock-Out' | 'Bed Crunch' | 'Doctor Shortage' | 'Lab Stock-Out';
  message: string;
  severity: 'info' | 'warning' | 'error';
  date: string;
  resolved: boolean;
}

export interface ResourceRedistribution {
  id: string;
  transferId: string; // e.g. TR-2026-001
  fromCenterId: string;
  fromCenterName: string;
  toCenterId: string;
  toCenterName: string;
  itemType: 'Medicine' | 'Bed' | 'Doctor' | 'Equipment' | 'Lab Kit';
  itemName: string; // Medicine name, "Bed Space", specialty, Equipment name, Lab Kit name
  quantity: number;
  reasoning: string;
  date: string;
  status: string; // Flexible status for logistics tracking workflows
  currentStepIndex: number; // For tracking the timeline sequence
  vehicleName?: string; // Assigned transport unit (Ambulance or Logistics truck)
  driverName?: string; // Driver name
  estimatedArrival?: string; // e.g. "In 25 mins" or "10:45 AM"
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
}

export interface CenterPerformanceReport {
  centerId: string;
  centerName: string;
  overallScore: number;
  issues: string[];
  recommendedActions: string[];
}

export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  role: 'District Admin' | 'PHC Admin' | 'CHC Admin' | 'Doctor' | 'Pharmacist' | 'Lab Technician';
  centerId?: string; // Optional: specific to PHC/CHC Admins, Doctors, Pharmacists, Lab Techs
  centerName?: string; // Cache the center name for easy display
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  language: 'en' | 'ta' | 'hi';
}
