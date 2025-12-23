import mongoose from "mongoose";
import model from "../models/userModel.js"

const connectDB = async () => {
    try {
        const connect = await mongoose.connect("mongodb://localhost:27017/user-admin-project");
        console.log(`MongoDB Connected: ${connect.connection.host}`)
    } catch (e) {
        console.log(e)
    }
}
export default connectDB;