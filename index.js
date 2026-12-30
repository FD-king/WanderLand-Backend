import express from "express";
import cors from "cors";
import { MongoClient, ObjectId } from "mongodb";
import "dotenv/config";
import { createRemoteJWKSet, jwtVerify } from "jose";

const app = express();
const PORT = process.env.PORT || 6969;

// Middleware
app.use(express.json());
app.use(cors());

// MongoDB connection URI
const client = new MongoClient(`${process.env.MONGODB_URL}`);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

const mongodb = await connectToMongoDB();
const db = mongodb.db("travel");
const destinationsCollection = db.collection("destinations");
const bookingsCollection = db.collection("my-bookings");

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader.split(" ")[1];

  !authHeader
    ? res.status(401).json({ message: "Unauthorized" })
    : !token && res.status(401).json({ message: "Unauthorized" });

  const JWKS = createRemoteJWKSet(
    new URL(`http://localhost:3000/api/auth/jwks`),
  );

  try {
    const { payload } = await jwtVerify(token, JWKS);
    next();
  } catch (error) {
    res.status(500).json({ message: "Token is not Verified" });
  }
};

app.post("/add-destination", async (req, res) => {
  const data = req.body;
  const result = await destinationsCollection.insertOne(data);
  console.log(data);
  res.send({ message: "Destination added successfully", data: result });
});

app.post("/bookings", async (req, res) => {
  const data = req.body;
  const result = await bookingsCollection.insertOne(data);
  res.send(result);
});

app.get("/my-bookings/:email", async (req, res) => {
  const email = req.params.email;
  const result = await bookingsCollection.find({ email: email }).toArray();
  res.send(result);
});

app.get("/destinations", async (req, res) => {
  const result = await destinationsCollection.find().toArray();
  res.send(result);
});

app.get("/featured-destinations", async (req, res) => {
  const result = await destinationsCollection.find().limit(5).toArray();
  res.send(result);
});

app.get("/destinations/:id", verifyToken, async (req, res) => {
  try {
    const id = req.params.id;

    const result = await destinationsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (result) {
      res.json(result);
    } else {
      res.status(404).json({ message: "Destination not found" });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
  }
});

app.put("/destinations/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const { _id, ...data } = req.body;

    const result = await destinationsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: data },
    );

    if (result.matchedCount === 0) {
      res.status(404).json({ message: "Destination not found" });
      return;
    }

    res.send({ message: "Destination updated successfully", data: result });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
  }
});

app.delete("/destinations/:id", async (req, res) => {
  const id = req.params.id;
  const result = await destinationsCollection.deleteOne({
    _id: new ObjectId(id),
  });
  res.send(result);
});

app.get("/", (req, res) => {
  res.send("Hello from the server side");
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
