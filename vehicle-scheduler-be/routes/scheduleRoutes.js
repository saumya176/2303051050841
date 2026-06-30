const express = require("express");
const axios = require("axios");

const optimizeVehicles = require("../services/scheduler");

const router = express.Router();

router.get("/schedule", async (req,res)=>{

    try{

        const depotsResponse =
            await axios.get(
              "http://4.224.186.213/evaluation-service/depots"
            );

        const vehiclesResponse =
            await axios.get(
              "http://4.224.186.213/evaluation-service/vehicles"
            );

        const depots = depotsResponse.data.depots;
        const vehicles = vehiclesResponse.data.vehicles;

        const result = depots.map(depot => {

            const optimized =
                optimizeVehicles(
                    vehicles,
                    depot.MechanicHours
                );

            return {

                depotId: depot.ID,

                mechanicHours:
                depot.MechanicHours,

                totalImpact:
                optimized.totalImpact,

                selectedVehicles:
                optimized.vehicles
            };
        });

        res.status(200).json(result);

    }catch(err){

        res.status(500).json({
            message:"Error",
            error:err.message
        });
    }
});

module.exports = router;