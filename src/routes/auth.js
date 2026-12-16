const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Driver = require('../models/Driver');
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const {body, validationResult} = require('express-validator');

const authMiddleware = require('../middleware/authMiddleware');


const registerValidation = [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('password').isLength({min: 6}).withMessage('Password should be at least 6 characters long'),
]

router.post('/register', registerValidation,async (req,res) => {
    const errors = validationResult(req);
    if(!errors.isEmpty()){
        return res.status(400).json({errors: errors.array()})
    }
    try {
        const {name, email, password, role} = req.body;

        if(!name || typeof name !== 'string' || !name.trim()){
            return res.status(400).json({
                success: false,
                message: "Name is required and should be a non-empty string"
            })
        }

        if(!email || typeof email !== 'string' || !email.trim()){ 
            return res.status(400).json({message :" Email is required and should be a non-empty string"})
        }

        if(!password || typeof password !== 'string' || password.length < 6){
            return res.status(400).json({
                success: false,
                message: "Password is required and should be at least 6 characters long"
            })
        }

        const existingUser = await User.findOne({email: email.trim().toLowerCase()})
        if(existingUser){
            return res.status(400).json({
                success: false,
                message: "User already exists"
            })
        }

        const hashedPassword = await bcrypt.hash(password, 10)
        const user = new User({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password:hashedPassword,
            role: role === 'driver' ? 'driver' : 'user'
        })

        await user.save();

        if(user.role === 'driver'){
            const driver = new Driver({
                userId: user._id
            })
            await driver.save();
        }

        const userResonse = user.toObject();
        delete userResonse.password;

        res.status(201).json({
            success: true,
            message: "User registered successfully",
            user: userResonse
        })
    } catch (error) {
        console.log(error);
        
    }
})


router.post('/login', async (req,res) => {
    try{
        const {email, password} = req.body;

        if(!email || !password){
            return res.status(400).json({message:"Email and password are required"})
        }

        const user = await User.findOne({email: email.trim().toLowerCase()})
        if(!user){
            return res.status(401).json({message:" Invalid email or password"})
        }

        const isMatch = await bcrypt.compare(password,user.password )
        if(!isMatch){
            return res.ststus(401).json({message:"Invalid email or password"})
        }

        const token = jwt.sign({userId: user._id}, process.env.JWT_SECRET, {expiresIn: '7d'})

        const userResonse = user.toObject();
        delete userResonse.password;

        res.status(200).json({
            success: true,
            message: "User logged in successfully",
            user: userResonse,
            token
        })
    }
    catch (err)
    {
        console.log(err)
    }
})

router.get('/me',authMiddleware, async (req,res) => {
    res.json({userId: req.userId})
}
)

module.exports = router; 