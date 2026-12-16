require("dotenv").config();

const express = require("express");
const app = express();
const mongoose = require("mongoose");
const PORT = process.env.PORT;
const cors = require("cors");

const authRoutes = require("./routes/auth");
const rideRoutes = require("./routes/rides");

app.use(cors({
  origin: [ 'http://localhost:5173']
}));


mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("Connected"))
  .catch((err) => console.log(err));

app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/rides", rideRoutes);


app.get("/", (req, res) => {
  res.send("Hello World!");
});

app.use((err, req, res, next)=>{
    console.error(err);
    const status = err.statusCode || err.status || 500;
    const message = err.message || "Internal Server Error";
    res.status(status).json({message})
})

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
