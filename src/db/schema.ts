import { pgTable, text, integer, boolean, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: text('id').primaryKey(), // Firebase Auth UID or local seed username
  username: text('username').notNull(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  role: text('role').notNull(), // 'District Admin' | 'PHC Admin' | 'CHC Admin' etc.
  centerId: text('center_id'),
  centerName: text('center_name'),
});

export const centers = pgTable('centers', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(), // 'PHC' | 'CHC'
  district: text('district').notNull(),
  totalBeds: integer('total_beds').notNull(),
  availableBeds: integer('available_beds').notNull(),
  totalDoctors: integer('total_doctors').notNull(),
  attendingDoctors: integer('attending_doctors').notNull(),
  performanceScore: integer('performance_score').notNull(),
  address: text('address').notNull(),
});

export const inventory = pgTable('inventory', {
  id: text('id').primaryKey(),
  centerId: text('center_id')
    .references(() => centers.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  currentStock: integer('current_stock').notNull(),
  incomingStock: integer('incoming_stock').notNull(),
  dailyUsage: integer('daily_usage').notNull(),
  expiryDate: text('expiry_date').notNull(),
  minRequiredStock: integer('min_required_stock').notNull(),
});

export const patientForecasts = pgTable('patient_forecasts', {
  id: text('id').primaryKey(),
  centerId: text('center_id')
    .references(() => centers.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  actualFootfall: integer('actual_footfall'),
  predictedFootfall: integer('predicted_footfall').notNull(),
  peakDayAlert: boolean('peak_day_alert').notNull(),
  resourceRecommendation: text('resource_recommendation').notNull(),
});

export const doctorShifts = pgTable('doctor_shifts', {
  id: text('id').primaryKey(),
  centerId: text('center_id')
    .references(() => centers.id, { onDelete: 'cascade' })
    .notNull(),
  doctorName: text('doctor_name').notNull(),
  specialty: text('specialty').notNull(),
  status: text('status').notNull(), // 'Present' | 'On Leave' | 'On Call'
  shift: text('shift').notNull(), // 'Morning' | 'Evening' | 'Night'
  date: text('date').notNull(),
});

export const labTests = pgTable('lab_tests', {
  id: text('id').primaryKey(),
  centerId: text('center_id')
    .references(() => centers.id, { onDelete: 'cascade' })
    .notNull(),
  testName: text('test_name').notNull(),
  category: text('category').notNull(),
  status: text('status').notNull(), // 'Available' | 'Low Kit Stock' | 'Out of Stock'
  testsRunCount: integer('tests_run_count').notNull(),
  kitsAvailable: integer('kits_available').notNull(),
});

export const alerts = pgTable('alerts', {
  id: text('id').primaryKey(),
  centerId: text('center_id')
    .references(() => centers.id, { onDelete: 'cascade' })
    .notNull(),
  centerName: text('center_name').notNull(),
  type: text('type').notNull(),
  message: text('message').notNull(),
  severity: text('severity').notNull(), // 'info' | 'warning' | 'error'
  date: text('date').notNull(),
  resolved: boolean('resolved').notNull(),
});

export const redistributions = pgTable('redistributions', {
  id: text('id').primaryKey(),
  transferId: text('transfer_id').notNull(),
  fromCenterId: text('from_center_id')
    .references(() => centers.id, { onDelete: 'cascade' })
    .notNull(),
  fromCenterName: text('from_center_name').notNull(),
  toCenterId: text('to_center_id')
    .references(() => centers.id, { onDelete: 'cascade' })
    .notNull(),
  toCenterName: text('to_center_name').notNull(),
  itemType: text('item_type').notNull(), // 'Medicine' | 'Bed' | 'Doctor' | 'Equipment' | 'Lab Kit'
  itemName: text('item_name').notNull(),
  quantity: integer('quantity').notNull(),
  reasoning: text('reasoning').notNull(),
  date: text('date').notNull(),
  status: text('status').notNull(),
  currentStepIndex: integer('current_step_index').notNull(),
  vehicleName: text('vehicle_name'),
  driverName: text('driver_name'),
  estimatedArrival: text('estimated_arrival'),
  priority: text('priority').notNull(), // 'Critical' | 'High' | 'Medium' | 'Low'
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  message: text('message').notNull(),
  timestamp: text('timestamp').notNull(),
  read: boolean('read').notNull(),
});
