/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { db } from './src/db/dbInstance';
import { 
  forecastMedicineDemand, 
  predictPatientFootfall, 
  predictBedOccupancy, 
  performCentreDiagnostics, 
  solveResourceRedistribution 
} from './src/db/forecasting';
import { GoogleGenAI } from '@google/genai';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json());

// Enable CORS support for robust cross-origin integration
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Request URL normalization middleware for Vercel Serverless Functions
app.use((req, res, next) => {
  const originalUrl = req.url;
  
  // 1. Recover original URL from Vercel forwarding headers if running in serverless env
  const forwardedUrl = (req.headers['x-forwarded-url'] || req.headers['x-forwarded-uri'] || req.headers['x-original-url']) as string | undefined;
  if (forwardedUrl) {
    try {
      if (forwardedUrl.startsWith('http://') || forwardedUrl.startsWith('https://')) {
        const parsed = new URL(forwardedUrl);
        req.url = parsed.pathname + parsed.search;
      } else {
        req.url = forwardedUrl;
      }
    } catch (e) {
      req.url = forwardedUrl;
    }
  }
  
  // 2. Normalize the path (strip index prefix if present)
  if (req.url.includes('/api/index.ts')) {
    req.url = req.url.replace('/api/index.ts', '');
  } else if (req.url.includes('/api/index')) {
    req.url = req.url.replace('/api/index', '');
  }
  
  // Ensure the URL starts with /api if it was intended as an API call
  if (!req.url.startsWith('/api') && (originalUrl.includes('/api/') || req.url.match(/^\/[a-zA-Z0-9_-]+/))) {
    const cleanPath = req.url.startsWith('/') ? req.url : '/' + req.url;
    if (!cleanPath.startsWith('/api') && (originalUrl.includes('/api/') || cleanPath.startsWith('/auth') || cleanPath.startsWith('/centers') || cleanPath.startsWith('/inventory') || cleanPath.startsWith('/patients') || cleanPath.startsWith('/beds') || cleanPath.startsWith('/doctors') || cleanPath.startsWith('/lab-tests') || cleanPath.startsWith('/alerts') || cleanPath.startsWith('/redistribution') || cleanPath.startsWith('/notifications') || cleanPath.startsWith('/reports') || cleanPath.startsWith('/chat'))) {
      req.url = '/api' + cleanPath;
    }
  }

  // Ensure leading slash and remove any duplicate slashes
  req.url = '/' + req.url.replace(/^\/+/, '').replace(/\/{2,}/g, '/');
  
  // Log request for debugging on Vercel
  console.log(`[DEBUG-API-TRACE] Normalized request URL from "${originalUrl}" (forwarded: "${forwardedUrl}") to "${req.url}"`);
  
  next();
});

// Initialize Gemini client lazily to avoid crashes if API key is not present.
let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn('GEMINI_API_KEY is not defined. The AI assistant will run in fallback simulation mode.');
    }
    aiClient = new GoogleGenAI({
      apiKey: key || 'MOCK_KEY_FOR_COMPILATION',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// ==========================================
// REST API ENDPOINTS
// ==========================================

// 1. Role-based Authentication
app.post('/api/auth/login', async (req, res) => {
  console.log('[DEBUG-API-TRACE] POST /api/auth/login was hit.');
  try {
    const { username, password } = req.body;
    console.log(`[DEBUG-API-TRACE] Payload: username="${username}", passwordLength=${password ? password.length : 0}`);

    console.log('[DEBUG-API-TRACE] Fetching users list via db.getUsers()...');
    const users = await db.getUsers();
    console.log(`[DEBUG-API-TRACE] db.getUsers() returned ${Array.isArray(users) ? users.length : typeof users} elements.`);
    
    const user = users.find(u => u.username === username);
    console.log(`[DEBUG-API-TRACE] User lookup result: ${user ? JSON.stringify(user) : 'NOT FOUND'}`);

    if (user && password === 'admin123') {
      console.log(`[DEBUG-API-TRACE] Success: Password matches. Returning status 200 with user.`);
      res.json({ success: true, user });
    } else {
      console.log(`[DEBUG-API-TRACE] Failure: Credentials invalid. user exists: ${!!user}`);
      res.status(401).json({ success: false, message: 'Invalid operational credentials' });
    }
  } catch (err: any) {
    console.error('[DEBUG-API-TRACE] EXCEPTION in /api/auth/login route:', err.message, err.stack);
    res.status(500).json({ 
      success: false, 
      message: `Database initialization or execution failed: ${err.message}`, 
      stack: err.stack 
    });
  }
});

// 2. Health Centers with real-time Diagnostics
app.get('/api/centers', async (req, res) => {
  try {
    const centers = await db.getCenters();
    const enhancedCenters = await Promise.all(centers.map(async c => {
      const inventory = await db.getInventory(c.id);
      const shifts = await db.getDoctorShifts(c.id);
      const labTests = await db.getLabTests(c.id);
      const alerts = await db.getAlerts();
      
      const diagnostics = performCentreDiagnostics(c, inventory, shifts, labTests, alerts);
      
      // Dynamically update the score in database state (in-memory only to prevent Vite hot-reload loops)
      await db.updateCenter(c.id, { performanceScore: diagnostics.overallScore }, false);

      const presentCount = shifts.filter(s => s.status === 'Present').length;

      return {
        ...c,
        attendingDoctors: presentCount,
        performanceScore: diagnostics.overallScore,
        diagnostics
      };
    }));
    res.json(enhancedCenters);
  } catch (err: any) {
    console.error('[SERVER ERROR] GET /api/centers failed:', err);
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/centers/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { totalBeds, availableBeds } = req.body;
    const updatedCenter = await db.updateCenter(id, { totalBeds, availableBeds });
    if (updatedCenter) {
      res.json(updatedCenter);
    } else {
      res.status(404).json({ error: 'Center not found' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Medicine Inventory Router
app.get('/api/inventory', async (req, res) => {
  try {
    const centerId = req.query.centerId as string;
    const rawInventory = await db.getInventory(centerId);
    
    // Forecast on-the-fly
    const forecastedInventory = rawInventory.map(item => {
      const forecast = forecastMedicineDemand(item);
      return {
        ...item,
        ...forecast
      };
    });
    res.json(forecastedInventory);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/inventory/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const updatedItem = await db.updateInventoryItem(id, updates);
    if (updatedItem) {
      // Generate low stock alerts if current stock drops below limit
      if (updatedItem.currentStock <= updatedItem.minRequiredStock) {
        const center = await db.getCenterById(updatedItem.centerId);
        await db.createAlert({
          centerId: updatedItem.centerId,
          centerName: center?.name || 'Unknown',
          type: 'Medicine Stock-Out',
          message: `Low stock warning: ${updatedItem.name} has only ${updatedItem.currentStock} units remaining (Safety limit: ${updatedItem.minRequiredStock}).`,
          severity: 'warning'
        });
      }
      res.json(updatedItem);
    } else {
      res.status(404).json({ error: 'Inventory record not found' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/inventory', async (req, res) => {
  try {
    const item = req.body;
    const newItem = await db.addInventoryItem(item);
    res.status(201).json(newItem);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Patient Footfall Predictions
app.get('/api/patients/forecast', async (req, res) => {
  try {
    const centerId = req.query.centerId as string;
    const centers = centerId ? [await db.getCenterById(centerId)].filter(Boolean) as any[] : await db.getCenters();
    
    const results: any[] = [];
    
    for (const center of centers) {
      const historical = await db.getPatientForecasts(center.id);
      const predictions = predictPatientFootfall(center, historical, 7);
      
      results.push({
        centerId: center.id,
        centerName: center.name,
        historical: historical.filter(f => f.actualFootfall !== undefined),
        forecast: predictions
      });
    }

    res.json(results);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Bed Occupancy Forecasts
app.get('/api/beds', async (req, res) => {
  try {
    const centers = await db.getCenters();
    const results = await Promise.all(centers.map(async c => {
      const historical = await db.getPatientForecasts(c.id);
      const tomorrowPrediction = predictPatientFootfall(c, historical, 1)[0];
      const status = predictBedOccupancy(c, tomorrowPrediction.predictedFootfall);

      // Auto-create alerts if critical occupancy is predicted
      if (status.riskLevel === 'Critical') {
        const alerts = await db.getAlerts();
        const activeAlerts = alerts.filter(a => a.centerId === c.id && a.type === 'Bed Crunch' && !a.resolved);
        if (activeAlerts.length === 0) {
          await db.createAlert({
            centerId: c.id,
            centerName: c.name,
            type: 'Bed Crunch',
            message: `Predictive Bed Alert: Predicted occupancy (${status.predictedBedsNeeded}/${c.totalBeds}) tomorrow exceeds safe margins. Action required.`,
            severity: 'error'
          });
        }
      }

      return {
        centerId: c.id,
        centerName: c.name,
        ...status
      };
    }));
    res.json(results);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Doctor Attendance
app.get('/api/doctors', async (req, res) => {
  try {
    const centerId = req.query.centerId as string;
    const date = req.query.date as string;
    res.json(await db.getDoctorShifts(centerId, date));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/doctors/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const updatedShift = await db.updateDoctorShift(id, { status });
    if (updatedShift) {
      // Audit shortage
      const centerId = updatedShift.centerId;
      const center = await db.getCenterById(centerId);
      if (center) {
        const activeShifts = await db.getDoctorShifts(centerId, updatedShift.date);
        const presentCount = activeShifts.filter(s => s.status === 'Present').length;
        if (presentCount / center.totalDoctors < 0.6) {
          await db.createAlert({
            centerId,
            centerName: center.name,
            type: 'Doctor Shortage',
            message: `Critical shortage: Staff attendance is at ${Math.round((presentCount / center.totalDoctors) * 100)}% today.`,
            severity: 'error'
          });
        }
      }
      res.json(updatedShift);
    } else {
      res.status(404).json({ error: 'Doctor shift record not found' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Laboratory Test Availability
app.get('/api/lab-tests', async (req, res) => {
  try {
    const centerId = req.query.centerId as string;
    res.json(await db.getLabTests(centerId));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/lab-tests/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    const updated = await db.updateLabTest(id, updates);
    if (updated) {
      // Generate alerts if out of stock
      if (updated.status === 'Out of Stock') {
        const center = await db.getCenterById(updated.centerId);
        await db.createAlert({
          centerId: updated.centerId,
          centerName: center?.name || 'Unknown',
          type: 'Lab Stock-Out',
          message: `Diagnostic test disruption: ${updated.testName} is offline. Reagents/Kits depleted.`,
          severity: 'error'
        });
      }
      res.json(updated);
    } else {
      res.status(404).json({ error: 'Lab test not found' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Alerts Center
app.get('/api/alerts', async (req, res) => {
  try {
    res.json(await db.getAlerts());
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/alerts/:id/resolve', async (req, res) => {
  try {
    const { id } = req.params;
    const success = await db.resolveAlert(id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 9. AI Resource Redistribution Solutions
app.get('/api/redistribution', async (req, res) => {
  try {
    // Propose solver solutions dynamically if requested, otherwise return database state
    const activeRedists = await db.getRedistributions();
    
    // Calculate automated AI proposals in real-time
    const centers = await db.getCenters();
    const inventories = await db.getInventory();
    const shifts = await db.getDoctorShifts();
    const labTests = await db.getLabTests();
    
    const aiProposals = solveResourceRedistribution(centers, inventories, shifts, labTests);
    
    res.json({
      active: activeRedists,
      aiProposals: aiProposals.filter(p => {
        // Avoid duplicate recommendations with already logged active ones
        return !activeRedists.some(a => 
          a.fromCenterId === p.fromCenterId && 
          a.toCenterId === p.toCenterId && 
          a.itemName === p.itemName &&
          (a.status === 'Pending' || a.status === 'Approved' || a.status === 'In Transit')
        );
      })
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/redistribution', async (req, res) => {
  try {
    const redist = req.body;
    const created = await db.addRedistribution(redist);
    res.status(201).json(created);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/redistribution/tick', async (req, res) => {
  try {
    await db.tickTransfers();
    res.json({ success: true, active: await db.getRedistributions(), notifications: await db.getNotifications() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/notifications', async (req, res) => {
  try {
    res.json(await db.getNotifications());
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notifications/clear', async (req, res) => {
  try {
    await db.clearNotifications();
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/redistribution/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'Approved' or 'Rejected'
    const updated = await db.updateRedistributionStatus(id, status);
    if (updated) {
      res.json(updated);
    } else {
      res.status(404).json({ error: 'Redistribution recommendation not found' });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 10. Underperforming Centre Diagnostics
app.get('/api/reports/underperforming', async (req, res) => {
  try {
    const centers = await db.getCenters();
    const reports = await Promise.all(centers.map(async c => {
      const inventory = await db.getInventory(c.id);
      const shifts = await db.getDoctorShifts(c.id);
      const labTests = await db.getLabTests(c.id);
      const alerts = await db.getAlerts();

      return performCentreDiagnostics(c, inventory, shifts, labTests, alerts);
    }));
    
    // Sort from lowest score (most underperforming) to highest
    res.json(reports.sort((a, b) => a.overallScore - b.overallScore));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 11. Multilingual AI Assistant Chat (Powered by server-side Gemini 3.5 Flash)
app.post('/api/chat', async (req, res) => {
  try {
    const { message, language = 'en', history = [] } = req.body;

    // Retrieve contextual database state for the LLM
    const centers = await db.getCenters();
    const inventory = await db.getInventory();
    const shifts = await db.getDoctorShifts();
    const alerts = (await db.getAlerts()).filter(a => !a.resolved);
    const labTests = await db.getLabTests();
    
    const diagnosticSummary = await Promise.all(centers.map(async c => {
      const report = performCentreDiagnostics(
        c, 
        inventory.filter(i => i.centerId === c.id),
        shifts.filter(s => s.centerId === c.id),
        labTests.filter(t => t.centerId === c.id),
        alerts
      );
      return {
        center: c.name,
        type: c.type,
        performanceScore: report.overallScore,
        issues: report.issues
      };
    }));

    const criticalMedicines = await Promise.all(inventory.filter(item => {
      const f = forecastMedicineDemand(item);
      return (f.predictedStockoutDays ?? 30) < 7;
    }).map(async i => {
      const center = await db.getCenterById(i.centerId);
      return {
        name: i.name,
        center: center?.name,
        stockLeft: i.currentStock,
        stockoutDays: Math.round(i.currentStock / Math.max(1, i.dailyUsage))
      };
    }));

    const bedOccupancies = centers.map(c => {
      const occupied = c.totalBeds - c.availableBeds;
      return {
        center: c.name,
        occupancy: `${occupied}/${c.totalBeds} (${Math.round((occupied / c.totalBeds) * 100)}%)`
      };
    });

    // Construct comprehensive clinical and logistical context prompt
    const systemInstruction = `
You are the District Medical Operations AI Officer for the District Health Center & Supply Chain Management Hub.
Your primary role is to coordinate resource redistributions, manage medicine stock-outs, predict staffing deficits, and diagnose operational failure modes.

Current District Operations Context:
1. Underperforming Diagnostics (Scores & Core Issues):
${JSON.stringify(diagnosticSummary, null, 2)}

2. Critical Medicine Stockouts (Expected to run out in <7 days):
${JSON.stringify(criticalMedicines, null, 2)}

3. Hospital Bed Occupancy Loads:
${JSON.stringify(bedOccupancies, null, 2)}

4. Active High-Severity Alerts:
${JSON.stringify(alerts.map(a => `[${a.centerName}] ${a.type}: ${a.message}`), null, 2)}

Strict Operational Rules:
- You must reply in the language requested by the user: English, Tamil (தமிழ்), or Hindi (हिन्दी).
- Ground your answers strictly in the current district operations context provided above.
- When asked which centers are running out of medicines this week, list them along with their stockout days and stock levels.
- When asked about bed capacity, name the hospital with the highest occupancy (e.g., CHC Chengalpattu with 90% load) and suggest bed redistributions.
- When asked where doctors should be assigned, point out low attendance centers and reference surplus centers.
- Format your response with beautiful, scannable markdown lists, clean bold headers, and structured tables where applicable. No technical logs, pings, or simulated infrastructure details. Keep it clinically professional.
`;

    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      // Simulate fallbacks if no API key
      const fallbackResponse = generateLocalSimulationResponse(message, language, criticalMedicines, bedOccupancies);
      return res.json({ reply: fallbackResponse, text: fallbackResponse });
    }

    const ai = getAi();
    
    // Map history to the required Gemini Content structure
    const chatContents: any[] = [];
    
    // Include conversation history
    history.forEach((h: any) => {
      chatContents.push({
        role: h.sender === 'user' ? 'user' : 'model',
        parts: [{ text: h.text }]
      });
    });

    // Append current message
    chatContents.push({
      role: 'user',
      parts: [{ text: message }]
    });

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: chatContents,
      config: {
        systemInstruction,
        temperature: 0.3,
      }
    });

    res.json({ reply: response.text, text: response.text });
  } catch (error: any) {
    console.error('Gemini API call failed:', error);
    const fallbackTxt = "The AI assistant is temporarily busy. Recommended clinical actions: Please verify medicine inventory charts and pending redistributions in the respective tabs.";
    res.status(500).json({ 
      error: 'Failed to generate operational insight.', 
      details: error.message,
      reply: fallbackTxt,
      text: fallbackTxt
    });
  }
});

// Fallback algorithm to generate rich replies in appropriate languages if API key is missing
function generateLocalSimulationResponse(msg: string, lang: 'en' | 'ta' | 'hi', criticalMeds: any[], beds: any[]): string {
  const text = msg.toLowerCase();
  
  if (lang === 'ta') {
    if (text.includes('medicine') || text.includes('மருந்து')) {
      return `### ⚠️ இந்த வாரம் மருந்து தீர்ந்துபோகும் PHC-கள்:
${criticalMeds.map(m => `- **${m.center}**: **${m.name}** (மீதமுள்ள அளவு: ${m.stockLeft} யூனிட்கள், தீர்ந்துபோகும் காலம்: **${m.stockoutDays} நாட்கள்**)`).join('\n')}

**பரிந்துரைக்கப்படும் நடவடிக்கை**: PHC மடிப்பாக்கம் போன்ற உபரி இருப்பு உள்ள மையங்களிலிருந்து வளங்களை மாற்றுங்கள்.`;
    }
    if (text.includes('bed') || text.includes('படுக்கை')) {
      return `### 🛏️ படுக்கை பற்றாக்குறை அறிக்கை:
- **CHC செங்கல்பட்டு**: மிக அதிக சுமை - 45/50 படுக்கைகள் நிரம்பியுள்ளன (**90%**).
- **PHC கோவில்பட்டி**: படுக்கை பற்றாக்குறை ஆபத்து - 11/12 படுக்கைகள் நிரம்பியுள்ளன (**91%**).

**பரிந்துரை**: PHC மடிப்பாக்கத்திலிருந்து 3 படுக்கை வசதிகளை செங்கல்பட்டு அல்லது கோவில்பட்டிக்கு மாற்றுங்கள்.`;
    }
    return `வணக்கம்! நான் மாவட்ட மருத்துவ செயல்பாட்டு அதிகாரி. மருந்து பற்றாக்குறை, படுக்கை இருப்பு மற்றும் மருத்துவர்கள் ஒதுக்கீடு குறித்து கேட்கலாம்.`;
  }

  if (lang === 'hi') {
    if (text.includes('medicine') || text.includes('दवा')) {
      return `### ⚠️ इस सप्ताह स्टॉक समाप्त होने वाले केंद्र:
${criticalMeds.map(m => `- **${m.center}**: **${m.name}** (बची हुई संख्या: ${m.stockLeft} यूनिट, स्टॉकआउट: **${m.stockoutDays} दिन**)`).join('\n')}

**अनुशंसित कार्रवाई**: कृपया तत्काल 'संसाधन पुनर्वितरण' (Resource Redistribution) टैब पर जाएं और संवितरण स्वीकृत करें।`;
    }
    if (text.includes('bed') || text.includes('बिस्तर') || text.includes('बेड')) {
      return `### 🛏️ बिस्तरों की उपलब्धता रिपोर्ट:
- **CHC चेंगलपट्टू**: अत्यधिक भार - 45/50 बेड भरे हुए हैं (**90%**)।
- **PHC कोविलपट्टी**: संकट - 11/12 बेड भरे हुए हैं (**91%**)।

**सुझाव**: खाली बेड वाले केंद्रों से चेंगलपट्टू में बेड स्थानांतरित करने की तत्काल सिफारिश की जाती है।`;
    }
    return `नमस्ते! मैं आपका जिला चिकित्सा परिचालन सहायक हूँ। आप मुझसे दवाओं की कमी, बेडों की स्थिति या डॉक्टरों की उपस्थिति के बारे में पूछ सकते हैं।`;
  }

  // English fallback
  if (text.includes('medicine') || text.includes('run out') || text.includes('stock')) {
    return `### ⚠️ Essential Medicine Stock Depletions (<7 days):
${criticalMeds.map(m => `- **${m.center}**: **${m.name}** has only ${m.stockLeft} units left (predicted stockout in **${m.stockoutDays} days**)`).join('\n')}

**Operational Suggestion**: Please trigger medicine transfers from **PHC Madipakkam** (possessing over 45 days surplus of essential drugs) via the **Resource Redistribution** controls.`;
  }
  if (text.includes('bed') || text.includes('hospital') || text.includes('occupancy')) {
    return `### 🛏️ Bed Capacity & Inpatient Demands:
- **CHC Chengalpattu**: **90% Occupancy** (45 of 50 beds filled). Critical safe margin alert.
- **PHC Kovilpatti**: **91% Occupancy** (11 of 12 beds filled). Extreme bed pressure.

**Operational Suggestion**: Transfer 3 clinical bed spaces from surplus centers (like **PHC Madipakkam** which has 12 vacant beds) to restore safe operational buffers.`;
  }
  if (text.includes('doctor') || text.includes('attendance') || text.includes('reassign')) {
    return `### 👨‍⚕️ Staff Attendance & Physician Shortages:
- **PHC Kovilpatti**: Operating with only **2 of 5** doctors present today. OPD patient queue times exceed 45 minutes.
- **CHC Chengalpattu**: Operating with 10 of 15 doctors due to critical medical leave constraints.

**Operational Suggestion**: Reassign 1 general practitioner shift from **PHC Madipakkam** (fully staffed, low footfall) to **PHC Kovilpatti** to manage high patient volumes.`;
  }

  return `### District Medical Operations Hub
Greetings! I am the District Operations AI Officer. I have fully parsed the real-time operational database. Here is what I can assist you with:
1. **Medicine Shortages**: Ask *"Which PHCs will run out of medicine?"* to see expiry and supply trajectories.
2. **Bed Crunch alerts**: Ask *"Which hospitals need additional beds?"* to monitor inpatient capacity.
3. **Staffing Allocation**: Ask *"Where should doctors be reassigned today?"* to resolve attendance gaps.
4. **General Assistance**: I support queries in **English**, **Tamil (தமிழ்)**, and **Hindi (हिन्दी)**. How can I optimize district healthcare delivery for you today?`;
}

// Global API error handler to expose real database/server errors in JSON format
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('[GLOBAL SERVER ERROR]:', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    stack: err.stack
  });
});

// ==========================================
// VITE DEV SERVER & PRODUCTION BUILD GATEWAY
// ==========================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[OK] AI Health Supply Chain Server running on http://localhost:${PORT}`);
    
    // Background simulation interval for transfer tracking live statuses (runs every 12 seconds)
    setInterval(async () => {
      try {
        await db.tickTransfers();
      } catch (err) {
        console.error('Error in background transfer simulation tick:', err);
      }
    }, 12000);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
