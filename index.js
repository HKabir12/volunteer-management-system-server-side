const express = require("express");
const cors = require("cors");
const app = express();
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const port = process.env.PORT || 3000;
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();

// middleware
app.use(
  cors({
    origin: ["http://localhost:5173"],
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// MongoDB connection
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.bdza3sb.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// Collections
// let volunteerCollection;
// let requestCollection;

async function run() {
  try {
    await client.connect();
    const db = client.db("volunteerdb");
    const volunteerCollection = db.collection("volunteers");
    const requestCollection = db.collection("volunteer_requests");
    app.get("/", (req, res) => {
      res.send(" Volunteer Management Server is running...");
    });

    //  Get all volunteer posts (with optional search)
    app.get("/volunteer-posts", async (req, res) => {
      try {
        const search = req.query.search || "";
        const query = { title: { $regex: search, $options: "i" } };
        const result = await volunteerCollection.find(query).toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  Get top 6 upcoming deadline posts
    app.get("/volunteer-posts/upcoming", async (req, res) => {
      try {
        const result = await volunteerCollection
          .find()
          .sort({ deadline: 1 })
          .limit(6)
          .toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  Get single post by ID
    app.get("/volunteer-posts/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const post = await volunteerCollection.findOne({
          _id: new ObjectId(id),
        });
        res.send(post);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  Create a new post
    app.post("/volunteer-posts", async (req, res) => {
      try {
        const post = req.body;
        const result = await volunteerCollection.insertOne(post);
        res.send({ success: true, insertedId: result.insertedId });
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  Update a post by ID
    app.put("/volunteer-posts/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const updatedPost = req.body;
        const result = await volunteerCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: updatedPost }
        );
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  Delete a post
    app.delete("/volunteer-posts/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const result = await volunteerCollection.deleteOne({
          _id: new ObjectId(id),
        });
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  Submit a volunteer request & decrease count
    app.post("/volunteer-requests", async (req, res) => {
      try {
        const request = req.body;
        const result = await requestCollection.insertOne(request);

        await volunteerCollection.updateOne(
          { _id: new ObjectId(request._id) },
          { $inc: { volunteersNeeded: -1 } }
        );

        res.send({ success: true, insertedId: result.insertedId });
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  Get all posts by organizer's email
    app.get("/my-posts", async (req, res) => {
      try {
        const email = req.query.email;
        const result = await volunteerCollection
          .find({ organizerEmail: email })
          .toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    // Get all requests by volunteer's email
    app.get("/my-requests", async (req, res) => {
      try {
        const email = req.query.email;
        const result = await requestCollection
          .find({ volunteerEmail: email })
          .toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  Delete a volunteer request by ID
    app.delete("/volunteer-requests/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const result = await requestCollection.deleteOne({ _id: id }); // keep as string _id
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  console.log(" MongoDB connected");
  } catch (error) {
    console.error(" MongoDB connection error:", error.message);
  }
}

run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Volunteer Management System Running");
});

app.listen(port, () => {
  console.log(` Server listening on port ${port}`);
});
