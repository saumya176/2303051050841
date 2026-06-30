const express = require("express");
const cors = require("cors");

const logger = require("./middleware/logger");

const scheduleRoutes =
require("./routes/scheduleRoutes");

const app = express();

app.use(cors());

app.use(express.json());

app.use(logger);

app.use("/api",scheduleRoutes);

app.listen(3000,()=>{

    console.log(
      "Server running on port 3000"
    );
});