const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
require("dotenv").config();
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  })
);
//"https://fastidious-wisp-787de6.netlify.app" ||

app.use(express.json());
app.use(cookieParser());

// MongoDB connection URI
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.bdza3sb.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// Optional: JWT verification middleware (uncomment to activate)
const verifyToken = (req, res, next) => {
  const token = req.cookies?.token;
  if (!token) return res.status(401).send({ message: "unauthorized access" });

  jwt.verify(token, process.env.JWT_ACCESS_SECRET, (err, decoded) => {
    if (err) return res.status(403).send({ message: "forbidden access" });
    req.decoded = decoded;
    next();
  });
};

async function run() {
  try {
    await client.connect();
    const db = client.db("volunteerdb");
    const volunteerCollection = db.collection("volunteers");
    const requestCollection = db.collection("volunteer_requests");

    // === Auth Routes ===
    app.post("/jwt", async (req, res) => {
      const user = req.body;
      if (!user?.email) {
        return res.status(400).send({ message: "Email required" });
      }

      const token = jwt.sign(user, process.env.JWT_ACCESS_SECRET, {
        expiresIn: "2h",
      });

      res
        .cookie("token", token, {
          httpOnly: true,
          secure: true,
          sameSite: "none",
        })
        .send({ success: true });
    });

    // === Volunteer Post Routes ===
    app.get("/volunteer-posts", async (req, res) => {
      try {
        const search = req.query.search || "";
        // MongoDB regex search on title, case-insensitive
        const query = { title: { $regex: search, $options: "i" } };
        const posts = await volunteerCollection.find(query).toArray();
        res.send(posts);
      } catch (err) {
        res.status(500).send({ message: err.message });
      }
    });

    app.get("/volunteer-posts/upcoming", async (req, res) => {
      try {
        const posts = await volunteerCollection
          .find()
          .sort({ deadline: 1 })
          .limit(6)
          .toArray();
        res.send(posts);
      } catch (err) {
        res.status(500).send({ message: err.message });
      }
    });

    app.get("/volunteer-posts/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const post = await volunteerCollection.findOne({
          _id: new ObjectId(id),
        });
        res.send(post);
      } catch (err) {
        res.status(500).send({ message: err.message });
      }
    });

    app.post("/volunteer-posts", async (req, res) => {
      try {
        const post = req.body;
        const result = await volunteerCollection.insertOne(post);
        res.send({ success: true, insertedId: result.insertedId });
      } catch (err) {
        res.status(500).send({ message: err.message });
      }
    });

    app.put("/volunteer-posts/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const updatedData = req.body;
        const result = await volunteerCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: updatedData }
        );
        res.send(result);
      } catch (err) {
        res.status(500).send({ message: err.message });
      }
    });

    app.delete("/volunteer-posts/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const result = await volunteerCollection.deleteOne({
          _id: new ObjectId(id),
        });
        res.send(result);
      } catch (err) {
        res.status(500).send({ message: err.message });
      }
    });

    // === Volunteer Request Routes ===
    app.post("/volunteer-requests", async (req, res) => {
      try {
        const request = req.body;
        const result = await requestCollection.insertOne(request);

        await volunteerCollection.updateOne(
          { _id: new ObjectId(request._id) },
          { $inc: { volunteersNeeded: -1 } }
        );

        res.send({ success: true, insertedId: result.insertedId });
      } catch (err) {
        res.status(500).send({ message: err.message });
      }
    });

    app.get(
      "/my-posts",
      /* verifyToken, */ async (req, res) => {
        const email = req.query.email;
        // if (req.decoded?.email !== email) return res.status(403).send({ message: "forbidden access" });

        try {
          const result = await volunteerCollection
            .find({ organizerEmail: email })
            .toArray();
          res.send(result);
        } catch (err) {
          res.status(500).send({ message: err.message });
        }
      }
    );

    app.get(
      "/my-requests",
      /* verifyToken, */ async (req, res) => {
        const email = req.query.email;
        // if (req.decoded?.email !== email) return res.status(403).send({ message: "forbidden access" });

        try {
          const result = await requestCollection
            .find({ volunteerEmail: email })
            .toArray();
          res.send(result);
        } catch (err) {
          res.status(500).send({ message: err.message });
        }
      }
    );

    app.delete("/volunteer-requests/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const result = await requestCollection.deleteOne({
          _id: new ObjectId(id),
        });
        res.send(result);
      } catch (err) {
        res.status(500).send({ message: err.message });
      }
    });
    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // Keep client open for server lifetime
  }
}

run().catch(console.dir);
app.get("/", (req, res) => {
  res.send("Volunteer Management System Running");
});
// Start server
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
