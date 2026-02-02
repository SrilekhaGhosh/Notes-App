import userSchema from "../models/userSchema.js";
import dotenv from "dotenv/config"
import jwt from "jsonwebtoken"
import bcrypt from "bcrypt"
import sessionSchema from "../models/sessionSchema.js";
import { verifyMail } from "../emailVerify/verifyMail.js";

export const register = async (req, res) => {
    try {
        const { userName, email, password } = req.body
        const existing = await userSchema.findOne({ email })
        if (existing) {
            return res.status(400).json({
                success: false,
                message: "User Allready Exist"
            })
        }
        const hashedPassword = await bcrypt.hash(password, 10)
        const user = await userSchema.create({ userName, email, password: hashedPassword })
        const token = jwt.sign({ id: user._id }, process.env.SECRETKEY, {
            expiresIn: "5m"
        })
        user.token = token
        await user.save()
        verifyMail(token,email)
        if (user) {
            return res.status(201).json({
                success: true,
                message: "User Registered Successfully",
                user
            })
        }
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        })
    }
}

export const login = async (req, res) => {
    try {
        const { email, password } = req.body
        const user = await userSchema.findOne({ email })
        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Unauthorised Access do register first"
            })
        } else {
            const passwordCheck = await bcrypt.compare(password, user.password)
            if (!passwordCheck) {
                return res.status(400).json({
                    success: false,
                    message: "Incorrect Password"
                })
            } else if (passwordCheck ) {
                await sessionSchema.findOneAndDelete({ userId: user._id })
                await sessionSchema.create({ userId: user._id })
                const accessToken = jwt.sign({ id: user._id }, process.env.SECRETKEY, {
                    expiresIn: "10days"
                })
                const refreshToken = jwt.sign({ id: user._id }, process.env.SECRETKEY, {
                    expiresIn: "30days"
                })
                user.isLoggedIn = true
                await user.save()
                return res.status(200).json({
                    success: true,
                    message: "User LoggedIn Successfully",
                    accessToken,
                    refreshToken,
                    user
                })
            } else {
                return res.status(401).json({
                    message: "Registered then LoggedIn"
                })
            }
        }
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        })
    }
}

export const logout = async (req, res) => {
    try {
        const existing = await sessionSchema.findOne({ userId: req.userId })
        const user = await userSchema.findById({ _id: req.userId })
        if (existing) {
            await sessionSchema.findOneAndDelete({ userId: req.userId })
            user.isLoggedIn = false
            await user.save()
            return res.status(200).json({
                success: true,
                message: "User LoggedOut Successfully"
            })
        } else {
            return res.status(400).json({
                success: false,
                message: "User Allready LoggedOut"
            })
        }
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        })
    }
}