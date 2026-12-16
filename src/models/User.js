const mongoose = require('mongoose');

const userschema = new mongoose.Schema({
    name:{
        type : String,
        required:true,
        trim:true
    },
    email:{
        type : String,
        required:true,
        trim:true,
        unique:true,
        lowercase:true
    },
    password:{
        type : String,
        required:true,
        minlength:6
    },
    role:{
        type : String,
        enum: ['user', 'driver'],
        default: 'user'
    }
}, {timestamps:true})


const User = mongoose.model('User', userschema);

module.exports = User;