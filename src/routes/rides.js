const express = require("express");
const router = express.Router();
const Driver = require("../models/Driver");
const {body, validationResult} = require('express-validator');

const authMiddleware = require("../middleware/authMiddleware");

const Ride = require("../models/Ride");

router.use(authMiddleware);

const createRideValidation = [
    body('pickupLocation').trim().notEmpty().withMessage('Pickup location is required'),
    body('dropoffLocation').trim().notEmpty().withMessage('Dropoff location is required'),
]

// Create a new ride
router.post("/", createRideValidation, async (req, res) => {
  try {
    const { pickupLocation, dropoffLocation } = req.body;

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    if (
      !pickupLocation ||
      typeof pickupLocation !== "string" ||
      !dropoffLocation ||
      typeof dropoffLocation !== "string"
    ) {
      return res
        .status(400)
        .json({
          message:
            "Pickup and dropoff locations are required and must be strings.",
        });
    }

    const ride = new Ride({
      passengerId: req.userId,
      pickupLocation: pickupLocation.trim(),
      dropoffLocation: dropoffLocation.trim(),
      status: "requested",
    });

    await ride.save();
    res.status(201).json(ride);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error creating ride.", error: error.message });
  }
});

// Get all rides for the authenticated user (as passenger or driver)
router.get("/", async (req, res,next) => {
  try {
    const rides = await Ride.find({
      $or: [{ passengerId: req.userId }, { driverId: req.userId }],
    })
      .sort({ createdAt: -1 })
      .populate("passengerId", "name email")
      .populate("driverId", "name email");

    res.status(200).json(rides);
  } catch (error) {
    next(error);
  }
});

// Get a specific ride by ID (only if the user is the passenger or driver)

router.get("/:id", async (req, res,next) => {
  try {
    const ride = await Ride.findById(req.params.id)
      .populate("passengerId", "name email")
      .populate("driverId", "name email");

    if (!ride) {
      return res.status(404).json({ message: "Ride not found." });
    }

    const isPassenger = ride.passengerId?._id?.toString() === req.userId;
    const isDriver = ride.driverId?._id?.toString() === req.userId;

    if (!isPassenger && !isDriver) {
      return res
        .status(403)
        .json({ message: "You are not authorized to view this ride." });
    }

    res.status(200).json(ride);
  } catch (error) {
    next(error);
  }
});

// accept a ride (only drivers can accept)

router.put("/:id/accept", async (req, res) => {
  try {
    const driver = await Driver.findOne({ userId: req.userId });
    console.log(req.userId);

    if (!driver) {
      return res
        .status(403)
        .json({ message: "Only drivers can accept rides." });
    }
    if (!driver.isAvailable) {
      return res
        .status(400)
        .json({ message: "You are currently not available to accept rides." });
    }

    const ride = await Ride.findById(req.params.id);
    if (!ride) {
      return res.status(404).json({ message: "Ride not found." });
    }

    if (ride.status !== "requested") {
      return res
        .status(400)
        .json({ message: "Ride is not available for acceptance." });
    }
    if (ride.driverId) {
      return res.status(400).json({ message: "Ride already has a driver." });
    }

    ride.driverId = req.userId;
    ride.status = "accepted";
    await ride.save();

    driver.isAvailable = false;
    await driver.save();

    const updatedRide = await Ride.findById(ride._id)
      .populate("passengerId", "name email")
      .populate("driverId", "name email");

    res.status(200).json(updatedRide);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error accepting ride.", error: error.message });
  }
});

router.put("/:id/start", async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) {
      return res.status(404).json({ message: "Ride not found." });
    }
    if (ride.driverId?.toString() !== req.userId.toString()) {
      return res
        .status(403)
        .json({ message: "You are not authorized to start this ride." });
    }

    if (ride.status !== "accepted") {
      return res.status(400).json({ message: "Ride cannot be started." });
    }

    ride.status = "started";
    ride.startedAt = new Date();
    await ride.save();

    const updatedRide = await Ride.findById(ride._id)
      .populate("passengerId", "name email")
      .populate("driverId", "name email");

    res.status(200).json(updatedRide);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error starting ride.", error: error.message });
  }
});

router.put('/:id/complete', async (req, res) => {
    try {
        const ride = await Ride.findById(req.params.id);
        if(!ride){
            return res.status(404).json({message:"Ride not found."})
        }
        if(ride.driverId?.toString() !== req.userId.toString()){
            return res.status(403).json({message:"You are not authorized to complete this ride."})
        }

        if(ride.status !== 'started'){
            return res.status(400).json({message:"Ride cannot be completed."})
        }

        const fare = req.body.fare !=null ? Number(req.body.fare) : null;

        ride.status = 'completed';
        ride.completedAt = new Date();
        if(fare !=null && !isNan(fare) && fare >= 0){
            ride.fare = fare;
        }

        await ride.save();

        const driver = await Driver.findOne({userId: req.userId});
        if(driver){
            driver.isAvailable = true;
            await driver.save();
        }

        const updatedRide = await Ride.findById(ride._id)
        .populate("passengerId", "name email")
        .populate("driverId", "name email");

        res.status(200).json(updatedRide);
    } catch (error) {
        return res.status(500).json({message:"Error completing ride.", error: error.message})
    }
})

router.put("/:id/cancel", async (req, res) => {
    try {
        const ride = await Ride.findById(req.params.id);
        if(!ride){
            return res.status(404).json({message:"Ride not found."})
        }
        const isPassenger = ride.passengerId?.toString() === req.userId.toString();
        const isDriver = ride.driverId?.toString() === req.userId.toString();

        if(!isPassenger && !isDriver){
            return res.status(403).json({message:"You are not authorized to cancel this ride."})
        }

        if(ride.status === 'completed' || ride.status === 'started' || ride.status === 'cancelled'){
            return res.status(400).json({message:"Ride cannot be cancelled."})
        }

        ride.status = 'cancelled';
        await ride.save();

        const driver = await Driver.findOne({userId: ride.driverId});
        if(driver){
            driver.isAvailable = true;
            await driver.save();
        }

        const updatedRide = await Ride.findById(ride._id)
        .populate("passengerId", "name email")
        .populate("driverId", "name email");

        res.status(200).json(updatedRide);
    } catch (error) {
        return res.status(500).json({message:"Error cancelling ride.", error: error.message})
    }
})

module.exports = router;
