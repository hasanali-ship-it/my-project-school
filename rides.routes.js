console.log("Ride routes LOADED");
const express = require("express");
const router = express.Router();

const rideController = require("../controllers/rideController");
const { protect, restrictTo } = require("../middleware/auth");

// STUDENT submits a ride request
router.post("/request", protect, restrictTo("student"), rideController.requestRide);

module.exports = router;