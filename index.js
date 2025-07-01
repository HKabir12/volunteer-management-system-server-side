const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
require("dotenv").config();
const { MongoClient, ServerApiVersion } = require("mongodb");
const { ObjectId } = require("mongodb");
const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(
  cors({
    origin: ["http://localhost:5173",],
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// JWT verification
const verifyToken = (req, res, next) => {
  const token = req?.cookies?.token;
  //console.log(token);
  if (!token) {
    return res.status(401).send({ message: "unauthorized access" });
  }

  jwt.verify(token, process.env.JWT_ACCESS_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).send({ message: "forbidden access" });
    }
    req.decoded = decoded;
    next();
  });
};

// MongoDB setup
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

    // JWT
    app.post("/jwt", async (req, res) => {
      const user = req.body;
      if (!user?.email)
        return res.status(400).send({ message: "Email required" });

      const token = jwt.sign(user, process.env.JWT_ACCESS_SECRET, {
        expiresIn: "2h",
      });

      res
        .cookie("token", token, {
          httpOnly: true,
          secure: true,
        })
        .send({ success: true });
    });

    //  Get all volunteer posts
    app.get("/volunteer-posts", verifyToken, async (req, res) => {
      try {
        const search = req.query.search || "";
        const query = { title: { $regex: search, $options: "i" } };
        const result = await volunteerCollection.find(query).toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  Get top 6 upcoming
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
        //console.log(req.body)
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
    app.delete("/volunteer-posts/:id", verifyToken, async (req, res) => {
      try {
        const id = req.params.id;
        //console.log(id)
        const result = await volunteerCollection.deleteOne({
          _id: new ObjectId(id),
        });
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    //  Submit a volunteer
    app.post("/volunteer-requests", verifyToken, async (req, res) => {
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

    //  Get all posts by  email
    
    app.get("/my-posts", verifyToken, async (req, res) => {
      const email = req.query.email;
      if (req.decoded.email !== email) {
        return res.status(403).send({ message: "forbidden access" });
      }

      const result = await volunteerCollection
        .find({ organizerEmail: email })
        .toArray();
      res.send(result);
    });

    app.get("/my-requests", verifyToken, async (req, res) => {
      const email = req.query.email;
      if (req.decoded.email !== email) {
        return res.status(403).send({ message: "forbidden access" });
      }

      const result = await requestCollection
        .find({ volunteerEmail: email })
        .toArray();
      res.send(result);
    });

    //  Delete a  by ID
    app.delete("/volunteer-requests/:id", verifyToken, async (req, res) => {
      try {
        const id = req.params.id;
        const result = await requestCollection.deleteOne({
          _id: new ObjectId(id),
        });
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });

    // await client.db("admin").command({ ping: 1 });
    // console.log(" Connected to MongoDB!");
  } catch (error) {
    console.error(" MongoDB connection error:", error.message);
  }
}

run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Volunteer Management System Running");
});

module.exports = app
// app.listen(port, () => {
//   console.log(` Server running on port ${port}`);
// });
