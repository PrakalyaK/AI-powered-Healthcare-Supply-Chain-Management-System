import { db as postgresDb } from './index.ts';
import * as schema from './schema.ts';
import { eq, and } from 'drizzle-orm';
import { seed } from './seed.ts';
import { 
  HealthCenter, 
  MedicineStock, 
  PatientForecast, 
  DoctorShift, 
  LabTest, 
  Alert, 
  ResourceRedistribution,
  User
} from '../types';

export class Database {
  constructor() {
    // Perform self-healing/seeding check asynchronously on module import
    seed()
      .then(() => {
        console.log('[DB Instance] Database seeding and diagnostic checks complete.');
      })
      .catch(err => {
        console.error('[DB Instance] Auto-seeding check failed:', err);
      });
  }

  // --- Centers API ---
  public async getCenters(): Promise<HealthCenter[]> {
    try {
      return await postgresDb.select().from(schema.centers) as HealthCenter[];
    } catch (error) {
      console.error("Database query failed [getCenters]:", error);
      throw new Error("Database query failed [getCenters]. Please try again later.", { cause: error });
    }
  }

  public async getCenterById(id: string): Promise<HealthCenter | undefined> {
    try {
      const results = await postgresDb.select().from(schema.centers).where(eq(schema.centers.id, id));
      return results[0] as HealthCenter | undefined;
    } catch (error) {
      console.error("Database query failed [getCenterById]:", error);
      throw new Error("Database query failed [getCenterById]. Please try again later.", { cause: error });
    }
  }

  public async updateCenter(id: string, updates: Partial<HealthCenter>, shouldPersist = true): Promise<HealthCenter | undefined> {
    try {
      const cleanUpdates: any = {};
      const allowedKeys = ['name', 'type', 'district', 'totalBeds', 'availableBeds', 'totalDoctors', 'attendingDoctors', 'performanceScore', 'address'];
      for (const key of Object.keys(updates)) {
        if (allowedKeys.includes(key) && (updates as any)[key] !== undefined) {
          cleanUpdates[key] = (updates as any)[key];
        }
      }
      if (Object.keys(cleanUpdates).length === 0) {
        return await this.getCenterById(id);
      }
      const results = await postgresDb.update(schema.centers)
        .set(cleanUpdates)
        .where(eq(schema.centers.id, id))
        .returning();
      return results[0] as HealthCenter | undefined;
    } catch (error) {
      console.error("Database query failed [updateCenter]:", error);
      throw new Error("Database query failed [updateCenter]. Please try again later.", { cause: error });
    }
  }

  // --- Inventory API ---
  public async getInventory(centerId?: string): Promise<MedicineStock[]> {
    try {
      if (centerId) {
        return await postgresDb.select().from(schema.inventory).where(eq(schema.inventory.centerId, centerId)) as MedicineStock[];
      }
      return await postgresDb.select().from(schema.inventory) as MedicineStock[];
    } catch (error) {
      console.error("Database query failed [getInventory]:", error);
      throw new Error("Database query failed [getInventory]. Please try again later.", { cause: error });
    }
  }

  public async updateInventoryItem(id: string, updates: Partial<MedicineStock>): Promise<MedicineStock | undefined> {
    try {
      const cleanUpdates: any = {};
      const allowedKeys = ['centerId', 'name', 'category', 'currentStock', 'incomingStock', 'dailyUsage', 'expiryDate', 'minRequiredStock'];
      for (const key of Object.keys(updates)) {
        if (allowedKeys.includes(key) && (updates as any)[key] !== undefined) {
          cleanUpdates[key] = (updates as any)[key];
        }
      }
      if (Object.keys(cleanUpdates).length === 0) {
        const results = await postgresDb.select().from(schema.inventory).where(eq(schema.inventory.id, id));
        return results[0] as MedicineStock | undefined;
      }
      const results = await postgresDb.update(schema.inventory)
        .set(cleanUpdates)
        .where(eq(schema.inventory.id, id))
        .returning();
      return results[0] as MedicineStock | undefined;
    } catch (error) {
      console.error("Database query failed [updateInventoryItem]:", error);
      throw new Error("Database query failed [updateInventoryItem]. Please try again later.", { cause: error });
    }
  }

  public async addInventoryItem(item: Omit<MedicineStock, 'id'>): Promise<MedicineStock> {
    try {
      const id = `m${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
      const newItem = { id, ...item };
      const results = await postgresDb.insert(schema.inventory).values(newItem).returning();
      return results[0] as MedicineStock;
    } catch (error) {
      console.error("Database query failed [addInventoryItem]:", error);
      throw new Error("Database query failed [addInventoryItem]. Please try again later.", { cause: error });
    }
  }

  // --- Patient Forecasts API ---
  public async getPatientForecasts(centerId?: string): Promise<PatientForecast[]> {
    try {
      if (centerId) {
        const list = await postgresDb.select().from(schema.patientForecasts).where(eq(schema.patientForecasts.centerId, centerId));
        return list.map(f => ({
          ...f,
          actualFootfall: f.actualFootfall ?? undefined
        })) as PatientForecast[];
      }
      const list = await postgresDb.select().from(schema.patientForecasts);
      return list.map(f => ({
        ...f,
        actualFootfall: f.actualFootfall ?? undefined
      })) as PatientForecast[];
    } catch (error) {
      console.error("Database query failed [getPatientForecasts]:", error);
      throw new Error("Database query failed [getPatientForecasts]. Please try again later.", { cause: error });
    }
  }

  // --- Doctor Shifts API ---
  public async getDoctorShifts(centerId?: string, date?: string): Promise<DoctorShift[]> {
    try {
      const allShifts = await postgresDb.select().from(schema.doctorShifts);
      
      let targetDate = date;
      if (!targetDate) {
        if (allShifts.length > 0) {
          const uniqueDates = Array.from(new Set(allShifts.map(ds => ds.date)))
            .sort((a, b) => b.localeCompare(a));
          const todayStr = new Date().toISOString().split('T')[0];
          if (uniqueDates.includes(todayStr)) {
            targetDate = todayStr;
          } else {
            targetDate = uniqueDates[0];
          }
        } else {
          targetDate = new Date().toISOString().split('T')[0];
        }
      }

      let filtered = allShifts.filter(ds => ds.date === targetDate);
      if (centerId) {
        filtered = filtered.filter(ds => ds.centerId === centerId);
      }
      return filtered as DoctorShift[];
    } catch (error) {
      console.error("Database query failed [getDoctorShifts]:", error);
      throw new Error("Database query failed [getDoctorShifts]. Please try again later.", { cause: error });
    }
  }

  public async updateDoctorShift(id: string, updates: Partial<DoctorShift>): Promise<DoctorShift | undefined> {
    try {
      const cleanUpdates: any = {};
      const allowedKeys = ['centerId', 'doctorName', 'specialty', 'status', 'shift', 'date'];
      for (const key of Object.keys(updates)) {
        if (allowedKeys.includes(key) && (updates as any)[key] !== undefined) {
          cleanUpdates[key] = (updates as any)[key];
        }
      }
      if (Object.keys(cleanUpdates).length === 0) {
        const results = await postgresDb.select().from(schema.doctorShifts).where(eq(schema.doctorShifts.id, id));
        return results[0] as DoctorShift | undefined;
      }
      const results = await postgresDb.update(schema.doctorShifts)
        .set(cleanUpdates)
        .where(eq(schema.doctorShifts.id, id))
        .returning();
      
      const updated = results[0] as DoctorShift | undefined;
      if (updated) {
        const centerId = updated.centerId;
        const centerShifts = await postgresDb.select().from(schema.doctorShifts).where(eq(schema.doctorShifts.centerId, centerId));
        const attending = centerShifts.filter(ds => ds.status === 'Present' && ds.date === updated.date).length;
        
        await postgresDb.update(schema.centers)
          .set({ attendingDoctors: attending })
          .where(eq(schema.centers.id, centerId));
      }
      return updated;
    } catch (error) {
      console.error("Database query failed [updateDoctorShift]:", error);
      throw new Error("Database query failed [updateDoctorShift]. Please try again later.", { cause: error });
    }
  }

  // --- Lab Tests API ---
  public async getLabTests(centerId?: string): Promise<LabTest[]> {
    try {
      if (centerId) {
        return await postgresDb.select().from(schema.labTests).where(eq(schema.labTests.centerId, centerId)) as LabTest[];
      }
      return await postgresDb.select().from(schema.labTests) as LabTest[];
    } catch (error) {
      console.error("Database query failed [getLabTests]:", error);
      throw new Error("Database query failed [getLabTests]. Please try again later.", { cause: error });
    }
  }

  public async updateLabTest(id: string, updates: Partial<LabTest>): Promise<LabTest | undefined> {
    try {
      const cleanUpdates: any = {};
      const allowedKeys = ['centerId', 'testName', 'category', 'status', 'testsRunCount', 'kitsAvailable'];
      for (const key of Object.keys(updates)) {
        if (allowedKeys.includes(key) && (updates as any)[key] !== undefined) {
          cleanUpdates[key] = (updates as any)[key];
        }
      }
      if (Object.keys(cleanUpdates).length === 0) {
        const results = await postgresDb.select().from(schema.labTests).where(eq(schema.labTests.id, id));
        return results[0] as LabTest | undefined;
      }
      const results = await postgresDb.update(schema.labTests)
        .set(cleanUpdates)
        .where(eq(schema.labTests.id, id))
        .returning();
      return results[0] as LabTest | undefined;
    } catch (error) {
      console.error("Database query failed [updateLabTest]:", error);
      throw new Error("Database query failed [updateLabTest]. Please try again later.", { cause: error });
    }
  }

  // --- Alerts API ---
  public async getAlerts(): Promise<Alert[]> {
    try {
      return await postgresDb.select().from(schema.alerts) as Alert[];
    } catch (error) {
      console.error("Database query failed [getAlerts]:", error);
      throw new Error("Database query failed [getAlerts]. Please try again later.", { cause: error });
    }
  }

  public async createAlert(alert: Omit<Alert, 'id' | 'date' | 'resolved'>): Promise<Alert> {
    try {
      const id = `a${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
      const newAlert = {
        id,
        ...alert,
        date: new Date().toISOString().split('T')[0],
        resolved: false
      };
      const results = await postgresDb.insert(schema.alerts).values(newAlert).returning();
      return results[0] as Alert;
    } catch (error) {
      console.error("Database query failed [createAlert]:", error);
      throw new Error("Database query failed [createAlert]. Please try again later.", { cause: error });
    }
  }

  public async resolveAlert(id: string): Promise<boolean> {
    try {
      const results = await postgresDb.update(schema.alerts)
        .set({ resolved: true })
        .where(eq(schema.alerts.id, id))
        .returning();
      return results.length > 0;
    } catch (error) {
      console.error("Database query failed [resolveAlert]:", error);
      throw new Error("Database query failed [resolveAlert]. Please try again later.", { cause: error });
    }
  }

  // --- Redistributions API ---
  public async getRedistributions(): Promise<ResourceRedistribution[]> {
    try {
      return await postgresDb.select().from(schema.redistributions) as ResourceRedistribution[];
    } catch (error) {
      console.error("Database query failed [getRedistributions]:", error);
      throw new Error("Database query failed [getRedistributions]. Please try again later.", { cause: error });
    }
  }

  public async addRedistribution(redist: Omit<ResourceRedistribution, 'id' | 'date' | 'status' | 'transferId' | 'currentStepIndex' | 'priority'> & { priority?: 'Critical' | 'High' | 'Medium' | 'Low' }): Promise<ResourceRedistribution> {
    try {
      const id = `r${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
      const allRedists = await postgresDb.select().from(schema.redistributions);
      const count = allRedists.length + 1;
      const transferId = `TR-2026-${String(count).padStart(3, '0')}`;
      
      const newRedist = {
        id,
        transferId,
        fromCenterId: redist.fromCenterId,
        fromCenterName: redist.fromCenterName,
        toCenterId: redist.toCenterId,
        toCenterName: redist.toCenterName,
        itemType: redist.itemType,
        itemName: redist.itemName,
        quantity: redist.quantity,
        reasoning: redist.reasoning,
        date: new Date().toISOString().split('T')[0],
        status: 'Pending',
        currentStepIndex: 0,
        vehicleName: null,
        driverName: null,
        estimatedArrival: null,
        priority: redist.priority || (redist.quantity > 500 || redist.itemType === 'Bed' ? 'Critical' : redist.quantity > 200 ? 'High' : 'Medium')
      };
      const results = await postgresDb.insert(schema.redistributions).values(newRedist).returning();
      return results[0] as ResourceRedistribution;
    } catch (error) {
      console.error("Database query failed [addRedistribution]:", error);
      throw new Error("Database query failed [addRedistribution]. Please try again later.", { cause: error });
    }
  }

  public async updateRedistributionStatus(id: string, status: string): Promise<ResourceRedistribution | undefined> {
    try {
      const results = await postgresDb.select().from(schema.redistributions).where(eq(schema.redistributions.id, id));
      const item = results[0];
      if (!item) return undefined;

      const WORKFLOWS: Record<string, string[]> = {
        Medicine: ['Pending', 'Approved', 'Packed', 'Vehicle Assigned', 'In Transit', 'Delivered', 'Inventory Updated'],
        'Lab Kit': ['Pending', 'Approved', 'Packed', 'Vehicle Assigned', 'In Transit', 'Delivered', 'Inventory Updated'],
        Bed: ['Pending', 'Ambulance Assigned', 'Patient Picked Up', 'En Route', 'Arrived', 'Admitted'],
        Doctor: ['Pending', 'Approved', 'Doctor Notified', 'Travelling', 'Checked In', 'Active'],
        Equipment: ['Pending', 'Approved', 'Packed', 'Vehicle Assigned', 'In Transit', 'Installed']
      };

      const updates: any = {};
      if (status === 'Rejected') {
        updates.status = 'Rejected';
        await this.addNotification(`Transfer proposal ${item.transferId} (${item.itemName}) has been REJECTED by District Administrator.`);
      } else if (status === 'Approved') {
        const steps = WORKFLOWS[item.itemType] || WORKFLOWS['Medicine'];
        updates.currentStepIndex = 1;
        updates.status = steps[1];

        if (item.itemType === 'Bed') {
          updates.vehicleName = 'AMB-TN-01-2045';
          updates.driverName = 'M. Selvam';
          updates.estimatedArrival = 'In 30 mins';
        } else if (item.itemType === 'Medicine' || item.itemType === 'Equipment' || item.itemType === 'Lab Kit') {
          updates.estimatedArrival = 'Calculating route...';
        } else if (item.itemType === 'Doctor') {
          updates.estimatedArrival = 'Pending notification';
        }

        await this.addNotification(`${item.itemType} transfer ${item.transferId} has been APPROVED. Starting live operations workflow: ${updates.status}.`);
      } else {
        updates.status = status;
      }

      const updatedResults = await postgresDb.update(schema.redistributions)
        .set(updates)
        .where(eq(schema.redistributions.id, id))
        .returning();
      return updatedResults[0] as ResourceRedistribution;
    } catch (error) {
      console.error("Database query failed [updateRedistributionStatus]:", error);
      throw new Error("Database query failed [updateRedistributionStatus]. Please try again later.", { cause: error });
    }
  }

  // --- Notifications API ---
  public async addNotification(message: string): Promise<void> {
    try {
      const id = `n${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
      await postgresDb.insert(schema.notifications).values({
        id,
        message,
        timestamp: new Date().toISOString(),
        read: false
      });
      
      const allNotifs = await postgresDb.select().from(schema.notifications);
      if (allNotifs.length > 50) {
        const sorted = allNotifs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        const toDelete = sorted.slice(50);
        for (const item of toDelete) {
          await postgresDb.delete(schema.notifications).where(eq(schema.notifications.id, item.id));
        }
      }
    } catch (error) {
      console.error("Failed to add notification:", error);
    }
  }

  public async getNotifications() {
    try {
      const notifs = await postgresDb.select().from(schema.notifications);
      return notifs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    } catch (error) {
      console.error("Failed to get notifications:", error);
      return [];
    }
  }

  public async clearNotifications(): Promise<void> {
    try {
      await postgresDb.delete(schema.notifications);
    } catch (error) {
      console.error("Failed to clear notifications:", error);
    }
  }

  // --- Users API ---
  public async getUsers(): Promise<User[]> {
    try {
      return await postgresDb.select().from(schema.users) as User[];
    } catch (error) {
      console.error("Database query failed [getUsers]:", error);
      throw new Error("Database query failed [getUsers]. Please try again later.", { cause: error });
    }
  }

  // --- Live Logistics Workflow Simulator Tick ---
  public async tickTransfers(): Promise<void> {
    try {
      const WORKFLOWS: Record<string, string[]> = {
        Medicine: ['Pending', 'Approved', 'Packed', 'Vehicle Assigned', 'In Transit', 'Delivered', 'Inventory Updated'],
        'Lab Kit': ['Pending', 'Approved', 'Packed', 'Vehicle Assigned', 'In Transit', 'Delivered', 'Inventory Updated'],
        Bed: ['Pending', 'Ambulance Assigned', 'Patient Picked Up', 'En Route', 'Arrived', 'Admitted'],
        Doctor: ['Pending', 'Approved', 'Doctor Notified', 'Travelling', 'Checked In', 'Active'],
        Equipment: ['Pending', 'Approved', 'Packed', 'Vehicle Assigned', 'In Transit', 'Installed']
      };

      const activeRedists = await postgresDb.select().from(schema.redistributions);
      for (const item of activeRedists) {
        const { id, status, itemType, currentStepIndex } = item;
        if (status === 'Pending' || status === 'Rejected') continue;

        const steps = WORKFLOWS[itemType] || WORKFLOWS['Medicine'];
        const finalStatus = steps[steps.length - 1];
        if (status === finalStatus) continue;

        const nextIndex = currentStepIndex + 1;
        if (nextIndex < steps.length) {
          const nextStatus = steps[nextIndex];
          const updates: any = {
            currentStepIndex: nextIndex,
            status: nextStatus
          };

          if (nextStatus === 'Vehicle Assigned' || nextStatus === 'Approved') {
            const vehicles = ['TRK-TN-19-A-8842', 'TRK-TN-22-C-1044', 'TRK-TN-05-D-5521'];
            const drivers = ['S. Kumaran', 'G. Venkatesh', 'A. John'];
            const rand = Math.floor(Math.random() * vehicles.length);
            updates.vehicleName = vehicles[rand];
            updates.driverName = drivers[rand];
            updates.estimatedArrival = 'In 45 mins';
          } else if (nextStatus === 'Ambulance Assigned') {
            const vehicles = ['AMB-TN-01-2045', 'AMB-TN-01-3112', 'AMB-TN-21-4509'];
            const drivers = ['M. Selvam', 'R. Karthik', 'P. Ganesan'];
            const rand = Math.floor(Math.random() * vehicles.length);
            updates.vehicleName = vehicles[rand];
            updates.driverName = drivers[rand];
            updates.estimatedArrival = 'In 30 mins';
          } else if (['In Transit', 'Travelling', 'Patient Picked Up', 'Doctor Notified'].includes(nextStatus)) {
            updates.estimatedArrival = 'In 20 mins';
          } else if (['Delivered', 'En Route', 'Arrived'].includes(nextStatus)) {
            updates.estimatedArrival = 'In 5 mins';
          } else if (nextStatus === finalStatus) {
            updates.estimatedArrival = 'Arrived';
          }

          const updatedItem = { ...item, ...updates } as ResourceRedistribution;
          await postgresDb.update(schema.redistributions).set(updates).where(eq(schema.redistributions.id, id));

          let msg = `${itemType} transfer ${item.transferId} status updated to: ${nextStatus}.`;
          if (nextStatus === finalStatus) {
            msg = `${itemType} transfer ${item.transferId} has reached destination ${item.toCenterName}. Destination database synchronized successfully.`;
            await this.executePhysicalTransfer(updatedItem);
          } else if (nextStatus === 'In Transit') {
            msg = `${itemType} transfer ${item.transferId} is now IN TRANSIT from ${item.fromCenterName} to ${item.toCenterName} via ${updatedItem.vehicleName}.`;
          } else if (nextStatus === 'En Route') {
            msg = `Patient transfer ${item.transferId} is en route to ${item.toCenterName} via ${updatedItem.vehicleName}.`;
          } else if (nextStatus === 'Doctor Notified') {
            msg = `Dr. in reassignment ${item.transferId} has acknowledged assignment and is preparing for transit.`;
          } else if (nextStatus === 'Patient Picked Up') {
            msg = `Ambulance ${updatedItem.vehicleName} has picked up the patient for transfer ${item.transferId}.`;
          }

          await this.addNotification(msg);
        }
      }
    } catch (error) {
      console.error("Failed during tickTransfers:", error);
    }
  }

  private async executePhysicalTransfer(item: ResourceRedistribution): Promise<void> {
    try {
      if (item.itemType === 'Medicine') {
        const fromMeds = await postgresDb.select().from(schema.inventory).where(and(eq(schema.inventory.centerId, item.fromCenterId), eq(schema.inventory.name, item.itemName)));
        const toMeds = await postgresDb.select().from(schema.inventory).where(and(eq(schema.inventory.centerId, item.toCenterId), eq(schema.inventory.name, item.itemName)));

        const sourceMed = fromMeds[0];
        const targetMed = toMeds[0];

        if (sourceMed) {
          await postgresDb.update(schema.inventory)
            .set({ currentStock: Math.max(0, sourceMed.currentStock - item.quantity) })
            .where(eq(schema.inventory.id, sourceMed.id));
        }

        if (targetMed) {
          await postgresDb.update(schema.inventory)
            .set({ currentStock: targetMed.currentStock + item.quantity })
            .where(eq(schema.inventory.id, targetMed.id));
        } else {
          await this.addInventoryItem({
            centerId: item.toCenterId,
            name: item.itemName,
            category: sourceMed?.category || 'General',
            currentStock: item.quantity,
            incomingStock: 0,
            dailyUsage: sourceMed?.dailyUsage || 10,
            expiryDate: sourceMed?.expiryDate || new Date(Date.now() + 180 * 24 * 3600 * 1000).toISOString().split('T')[0],
            minRequiredStock: sourceMed?.minRequiredStock || 100
          });
        }

        const allAlerts = await postgresDb.select().from(schema.alerts).where(and(eq(schema.alerts.centerId, item.toCenterId), eq(schema.alerts.type, 'Medicine Stock-Out')));
        const matchingAlert = allAlerts.find(a => a.message.includes(item.itemName));
        if (matchingAlert) {
          await postgresDb.update(schema.alerts).set({ resolved: true }).where(eq(schema.alerts.id, matchingAlert.id));
        }
      } else if (item.itemType === 'Lab Kit') {
        const targetTests = await postgresDb.select().from(schema.labTests).where(eq(schema.labTests.centerId, item.toCenterId));
        const testNeed = targetTests.find(lt => lt.testName.toLowerCase().includes(item.itemName.toLowerCase().replace(' kit', '')));
        if (testNeed) {
          await postgresDb.update(schema.labTests)
            .set({ kitsAvailable: testNeed.kitsAvailable + item.quantity, status: 'Available' })
            .where(eq(schema.labTests.id, testNeed.id));
        }

        const sourceTests = await postgresDb.select().from(schema.labTests).where(eq(schema.labTests.centerId, item.fromCenterId));
        const testSource = sourceTests.find(lt => lt.testName.toLowerCase().includes(item.itemName.toLowerCase().replace(' kit', '')));
        if (testSource) {
          await postgresDb.update(schema.labTests)
            .set({ kitsAvailable: Math.max(0, testSource.kitsAvailable - item.quantity) })
            .where(eq(schema.labTests.id, testSource.id));
        }

        const allAlerts = await postgresDb.select().from(schema.alerts).where(and(eq(schema.alerts.centerId, item.toCenterId), eq(schema.alerts.type, 'Lab Stock-Out')));
        if (allAlerts.length > 0) {
          await postgresDb.update(schema.alerts).set({ resolved: true }).where(eq(schema.alerts.id, allAlerts[0].id));
        }
      } else if (item.itemType === 'Bed') {
        const fromCenter = await this.getCenterById(item.fromCenterId);
        const toCenter = await this.getCenterById(item.toCenterId);

        if (fromCenter) {
          await postgresDb.update(schema.centers)
            .set({ availableBeds: Math.min(fromCenter.totalBeds, fromCenter.availableBeds + item.quantity) })
            .where(eq(schema.centers.id, fromCenter.id));
        }
        if (toCenter) {
          await postgresDb.update(schema.centers)
            .set({ availableBeds: Math.max(0, toCenter.availableBeds - item.quantity) })
            .where(eq(schema.centers.id, toCenter.id));
        }

        const allAlerts = await postgresDb.select().from(schema.alerts).where(and(eq(schema.alerts.centerId, item.toCenterId), eq(schema.alerts.type, 'Bed Crunch')));
        if (allAlerts.length > 0) {
          await postgresDb.update(schema.alerts).set({ resolved: true }).where(eq(schema.alerts.id, allAlerts[0].id));
        }
      } else if (item.itemType === 'Doctor') {
        const fromShifts = await postgresDb.select().from(schema.doctorShifts).where(and(eq(schema.doctorShifts.centerId, item.fromCenterId), eq(schema.doctorShifts.status, 'Present'), eq(schema.doctorShifts.date, item.date)));
        if (fromShifts.length > 0) {
          const shiftToMove = fromShifts[0];
          await postgresDb.update(schema.doctorShifts)
            .set({
              centerId: item.toCenterId,
              doctorName: `${shiftToMove.doctorName.replace(' (Transferred)', '')} (Transferred)`
            })
            .where(eq(schema.doctorShifts.id, shiftToMove.id));

          const fromCenter = await this.getCenterById(item.fromCenterId);
          const toCenter = await this.getCenterById(item.toCenterId);

          if (fromCenter) {
            await postgresDb.update(schema.centers)
              .set({ attendingDoctors: Math.max(0, fromCenter.attendingDoctors - 1) })
              .where(eq(schema.centers.id, fromCenter.id));
          }
          if (toCenter) {
            await postgresDb.update(schema.centers)
              .set({ attendingDoctors: toCenter.attendingDoctors + 1 })
              .where(eq(schema.centers.id, toCenter.id));
          }
        }

        const allAlerts = await postgresDb.select().from(schema.alerts).where(and(eq(schema.alerts.centerId, item.toCenterId), eq(schema.alerts.type, 'Doctor Shortage')));
        if (allAlerts.length > 0) {
          await postgresDb.update(schema.alerts).set({ resolved: true }).where(eq(schema.alerts.id, allAlerts[0].id));
        }
      } else if (item.itemType === 'Equipment') {
        const targetCenter = await this.getCenterById(item.toCenterId);
        if (targetCenter) {
          await postgresDb.update(schema.centers)
            .set({ performanceScore: Math.min(100, targetCenter.performanceScore + 5) })
            .where(eq(schema.centers.id, targetCenter.id));
        }
      }
    } catch (error) {
      console.error("Failed physical transfer:", error);
    }
  }
}

export const db = new Database();
