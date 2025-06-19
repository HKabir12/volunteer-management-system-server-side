const express = require("express");
const app = express();
const cors = require("cors");
const port = process.env.PORT || 5000;
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.bdza3sb.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    await client.connect();
    const db = client.db("volunteerdb");
    const volunteerCollection = db.collection("volunteers");
    const requestCollection = db.collection("volunteer_requests");

    // ➤ Create a new volunteer post
    app.post("/volunteer-posts", async (req, res) => {
      const postData = req.body;
      const result = await volunteerCollection.insertOne(postData);
      res.send({ success: true, insertedId: result.insertedId });
    });

    // ➤ Get all posts with optional search by title
    app.get("/volunteer-posts", async (req, res) => {
      const search = req.query.search || "";
      const query = {
        title: { $regex: search, $options: "i" },
      };
      const result = await volunteerCollection.find(query).toArray();
      res.send(result);
    });

    // ➤ Get top 6 upcoming deadline posts
    app.get("/volunteer-posts/upcoming", async (req, res) => {
      const result = await volunteerCollection
        .find({})
        .sort({ deadline: 1 }) // ascending by deadline
        .limit(6)
        .toArray();
      res.send(result);
    });

    // ➤ Get post by ID
    app.get("/volunteer-posts/:id", async (req, res) => {
      const id = req.params.id;
      const post = await volunteerCollection.findOne({ _id: new ObjectId(id) });
      res.send(post);
    });

    // ➤ Update post by ID
    app.put("/volunteer-posts/:id", async (req, res) => {
      const id = req.params.id;
      const updatedPost = req.body;
      const result = await volunteerCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: updatedPost }
      );
      res.send(result);
    });

    // ➤ Delete a volunteer post by ID
    app.delete("/volunteer-posts/:id", async (req, res) => {
      const id = req.params.id;
      const result = await volunteerCollection.deleteOne({
        _id: new ObjectId(id),
      });
      res.send(result);
    });

    // ➤ Volunteer request submission + decrease volunteer count
    app.post("/volunteer-requests", async (req, res) => {
      const request = req.body;
      try {
        const result = await requestCollection.insertOne(request);
        await volunteerCollection.updateOne(
          { _id: new ObjectId(request._id) },
          { $inc: { volunteersNeeded: -1 } }
        );
        res.send({ success: true, insertedId: result.insertedId });
      } catch (error) {
        res.status(500).send({ success: false, message: error.message });
      }
    });

    // ➤ Get current user's created posts
    app.get("/my-posts", async (req, res) => {
      const email = req.query.email;
      const result = await volunteerCollection
        .find({ organizerEmail: email })
        .toArray();
      res.send(result);
    });

    // ➤ Get current user's volunteer requests
    app.get("/my-requests", async (req, res) => {
      const email = req.query.email;
      const result = await requestCollection
        .find({ volunteerEmail: email })
        .toArray();
      res.send(result);
    });

    // ➤ Delete a request
    app.delete("/volunteer-requests/:id", async (req, res) => {
      const id = req.params.id;
     // console.log("Deleting request with id:", id);
      const result = await requestCollection.deleteOne({ _id: id });
      res.send(result);
    });

    // ➤ Ping DB
    await db.command({ ping: 1 });
    console.log("✅ Successfully connected to MongoDB!");
  } finally {
    // optional: await client.close();
  }
}

run().catch(console.dir);

// ➤ Default route
app.get("/", (req, res) => {
  res.send("Volunteer Management System Running");
});

// ➤ Start server
app.listen(port, () => {
  console.log(`🚀 Server listening on port ${port}`);
});
