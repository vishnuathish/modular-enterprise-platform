import mongoose from "mongoose";

const userSessionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        refreshTokenHash: {
            type: String,
            required: true,
        },
        sessionId: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        lastUsedAt: {
            type: Date,
            default: Date.now,
        },
        deviceName: {
            type: String,
            trim: true,
        },
        deviceType: {
            type: String,
            enum: ["DESKTOP", "MOBILE", "TABLET", "OTHER"],
            default: "OTHER",
        },
        ipAddress: {
            type: String,
        },
        expiresAt: {
            type: Date,
            required: true,
        },
        isRevoked: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);

// Automatically remove expired sessions
userSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const UserSession = mongoose.model("UserSession", userSessionSchema);

export default UserSession;