import mongoose from "mongoose";

const roleSchema = new mongoose.Schema(
    {
        role: {
            type: String,
            required: true,
            uppercase: true,
            trim: true,
            enum: ["ADMIN", "EMPLOYEE", "EMPLOYER", "MANAGER"],
        },
        permissions: [
            {
                type: String,
                uppercase: true,
                trim: true,
                enum: ["CREATE", "DELETE", "EDIT", "VIEW"],
            },
        ],
        moduleName:{
            type: String,
            enum: ["CRM", "RECRUITMENT", "FINANCE", "ERP"],
        }
    },
    {
        timestamps: true,
    }
);

const Role = mongoose.model("roleandpermissions", roleSchema);

export default Role;