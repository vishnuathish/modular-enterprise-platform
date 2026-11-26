import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: true,
        },
        roleAndPermissonId: [
            {
                roleAndPermissoinId: {
                    type: String,
                    required: true,
                },
            },
        ],
        hasAccessFor:[
            {
                trim: true,
                type:String,
                enum: ["CRM", "RECRUITMENT", "FINANCE", "ERP"],
            }
        ],
        isActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    }
);

const User = mongoose.model("User", userSchema);

export default User;