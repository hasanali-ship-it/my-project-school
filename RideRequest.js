const mongoose = require("mongoose");

const rideRequestSchema = new mongoose.Schema({
    studentId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Student", 
        required: true 
    },

    pickupLocation: { 
        type: String, 
        required: true 
    },

    dropoffLocation: { 
        type: String, 
        required: true 
    },

    time: { 
        type: Date, 
        required: true 
    },

    status: { 
        type: String, 
        enum: ["pending", "accepted", "rejected"],
        default: "pending"
    }
}, { timestamps: true });

module.exports = mongoose.model("RideRequest", rideRequestSchema);
