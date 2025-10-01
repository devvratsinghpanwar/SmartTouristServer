import { Router, Request, Response } from "express";
const DatabaseModels = require("../models/index");
const { RegistrationService } = require("../services/registrationService");
const { AlertService } = require("../services/alertService");
const { LocationService } = require("../services/locationService");
const { getDb } = require("../config/mongodb");

const router = Router();

// Initialize services (we'll pass the database instance when available)
let registrationService: any;
let alertService: any;
let locationService: any;

// Initialize services with database connection
const initializeServices = async () => {
  const db = await getDb();
  const models = new DatabaseModels(db);
  
  registrationService = new RegistrationService(models);
  alertService = new AlertService(models);
  locationService = new LocationService(models);
};

// Call initialization
initializeServices().catch(console.error);

// GET /api/tourists -> Get all tourists for the dashboard
router.get("/", async (req: Request, res: Response) => {
  try {
    if (!registrationService) {
      return res.status(503).json({ message: "Service not initialized" });
    }

    const {
      includeInactive = false,
      limit = 1000,
      skip = 0,
      includeSensitiveData = false,
    } = req.query;

    // Validate query parameters (optional, but ensures all paths return)
    if (
      typeof includeInactive !== 'string' ||
      typeof limit !== 'string' ||
      typeof skip !== 'string' ||
      typeof includeSensitiveData !== 'string'
    ) {
      return res.status(400).json({ message: "Invalid query parameters" });
    }

    const tourists = await registrationService.getAllTourists({
      includeInactive: includeInactive === 'true',
      limit: parseInt(limit as string) || 1000,
      skip: parseInt(skip as string) || 0,
      includeSensitiveData: includeSensitiveData === 'true',
    });

    return res.json(tourists);
  } catch (error) {
    console.error('[Routes] Failed to get tourists:', error);
    return res.status(500).json({ 
      message: error instanceof Error ? error.message : 'Internal Server Error' 
    });
  }
});

// POST /api/tourists/register -> Register a new tourist
router.post("/register", async (req: Request, res: Response) => {
  try {
    if (!registrationService) {
      return res.status(503).json({ message: "Service not initialized" });
    }

    const { kyc, itinerary, emergencyContacts, tripDurationDays } = req.body;

    if (!kyc || !itinerary || !emergencyContacts || !tripDurationDays) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const result = await registrationService.registerTourist({
      kyc,
      itinerary,
      emergencyContacts,
      tripDurationDays,
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error('[Routes] Registration failed:', error);
    return res.status(500).json({ 
      message: error instanceof Error ? error.message : 'Registration failed' 
    });
  }
});

// PATCH /api/tourists/:digitalId/location -> Update tourist location from mobile
router.patch("/:digitalId/location", async (req: Request, res: Response) => {
  try {
    if (!locationService) {
      return res.status(503).json({ message: "Service not initialized" });
    }

    const { digitalId } = req.params;
    const { lat, lng, accuracy, altitude, speed, heading, address, batteryLevel, isEmergency } = req.body;

    if (!digitalId || lat === undefined || lng === undefined) {
      return res.status(400).json({ message: "Missing digitalId or location data" });
    }

    const result = await locationService.updateLocation(digitalId, {
      latitude: lat,
      longitude: lng,
      accuracy,
      altitude,
      speed,
      heading,
      address,
      batteryLevel,
      isEmergency,
    });

    return res.json(result);
  } catch (error) {
    console.error('[Routes] Location update failed:', error);
    return res.status(500).json({ 
      message: error instanceof Error ? error.message : 'Location update failed' 
    });
  }
});

// PATCH /api/tourists/:digitalId/alert -> Trigger a panic alert from mobile
router.patch("/:digitalId/alert", async (req: Request, res: Response) => {
  try {
    if (!alertService) {
      return res.status(503).json({ message: "Service not initialized" });
    }

    const { digitalId } = req.params;

    if (!digitalId) {
      return res.status(400).json({ message: "Missing digitalId" });
    }

    // Trigger panic alert
    const result = await alertService.updatePanicAlert(digitalId);

    return res.json(result);
  } catch (error) {
    console.error('[Routes] Alert trigger failed:', error);
    return res.status(500).json({ 
      message: error instanceof Error ? error.message : 'Alert trigger failed' 
    });
  }
});

// GET /api/tourists/:digitalId -> Get specific tourist details
router.get("/:digitalId", async (req: Request, res: Response) => {
  try {
    if (!registrationService) {
      return res.status(503).json({ message: "Service not initialized" });
    }

    const { digitalId } = req.params;
    const tourist = await registrationService.getTouristByDigitalId(digitalId);

    if (!tourist) {
      return res.status(404).json({ message: "Tourist not found" });
    }

    return res.json(tourist);
  } catch (error) {
    console.error('[Routes] Failed to get tourist:', error);
    return res.status(500).json({ 
      message: error instanceof Error ? error.message : 'Failed to retrieve tourist' 
    });
  }
});

// GET /api/tourists/:digitalId/location -> Get tourist's current location
router.get("/:digitalId/location", async (req: Request, res: Response) => {
  try {
    if (!locationService) {
      return res.status(503).json({ message: "Service not initialized" });
    }

    const { digitalId } = req.params;
    const location = await locationService.getCurrentLocation(digitalId);

    if (!location) {
      return res.status(404).json({ message: "Location not found" });
    }

    return res.json(location);
  } catch (error) {
    console.error('[Routes] Failed to get location:', error);
    return res.status(500).json({ 
      message: error instanceof Error ? error.message : 'Failed to retrieve location' 
    });
  }
});

// GET /api/tourists/:digitalId/location/history -> Get tourist's location history
router.get("/:digitalId/location/history", async (req: Request, res: Response) => {
  try {
    if (!locationService) {
      return res.status(503).json({ message: "Service not initialized" });
    }

    const { digitalId } = req.params;
    const { startDate, endDate, limit, skip, emergencyOnly } = req.query;

    const history = await locationService.getLocationHistory(digitalId, {
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
      limit: limit ? parseInt(limit as string) : undefined,
      skip: skip ? parseInt(skip as string) : undefined,
      emergencyOnly: emergencyOnly === 'true',
    });

    return res.json(history);
  } catch (error) {
    console.error('[Routes] Failed to get location history:', error);
    return res.status(500).json({ 
      message: error instanceof Error ? error.message : 'Failed to retrieve location history' 
    });
  }
});

// GET /api/tourists/:digitalId/alerts -> Get tourist's alerts
router.get("/:digitalId/alerts", async (req: Request, res: Response) => {
  try {
    if (!alertService) {
      return res.status(503).json({ message: "Service not initialized" });
    }

    const { digitalId } = req.params;
    const { status, limit, skip } = req.query;

    const alerts = await alertService.getAlertsByTourist(digitalId, {
      status: status as any,
      limit: limit ? parseInt(limit as string) : undefined,
      skip: skip ? parseInt(skip as string) : undefined,
    });

    return res.json(alerts);
  } catch (error) {
    console.error('[Routes] Failed to get alerts:', error);
    return res.status(500).json({ 
      message: error instanceof Error ? error.message : 'Failed to retrieve alerts' 
    });
  }
});

// POST /api/tourists/:digitalId/alerts -> Create custom alert
router.post("/:digitalId/alerts", async (req: Request, res: Response) => {
  try {
    if (!alertService) {
      return res.status(503).json({ message: "Service not initialized" });
    }

    const { digitalId } = req.params;
    const { type, message, severity, location, metadata } = req.body;

    if (!type || !message || !severity) {
      return res.status(400).json({ message: "Missing required alert fields" });
    }

    const result = await alertService.triggerAlert(digitalId, {
      type,
      message,
      severity,
      location,
      metadata,
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error('[Routes] Failed to create alert:', error);
    return res.status(500).json({ 
      message: error instanceof Error ? error.message : 'Failed to create alert' 
    });
  }
});

// GET /api/alerts -> Get all active alerts (for dashboard)
router.get("/alerts/active", async (req: Request, res: Response) => {
  try {
    if (!alertService) {
      return res.status(503).json({ message: "Service not initialized" });
    }

    const { severity, limit, skip } = req.query;

    const alerts = await alertService.getAllActiveAlerts({
      severity: severity as any,
      limit: limit ? parseInt(limit as string) : undefined,
      skip: skip ? parseInt(skip as string) : undefined,
    });

    return res.json(alerts);
  } catch (error) {
    console.error('[Routes] Failed to get active alerts:', error);
    return res.status(500).json({ 
      message: error instanceof Error ? error.message : 'Failed to retrieve active alerts' 
    });
  }
});

module.exports = router;
