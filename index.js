const express = require("express");
const app = express();
const cors = require("cors");
const port = process.env.PORT || 5000;
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");

require("dotenv").config();

app.use(
  cors({
    origin: ["http://localhost:5174", "https://sunny-zuccutto-3eb4dd.netlify.app/"], 
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.bdza3sb.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// JWT
app.post("/jwt", (req, res) => {
  const { email } = req.body;
  const token = jwt.sign({ email }, process.env.JWT_SECRET, {
    expiresIn: "2h",
  });
  res
    .cookie("token", token, {
      httpOnly: true,
      secure: false,
      sameSite: "strict",
      maxAge: 2 * 60 * 60 * 1000,
    })
    .send({ success: true });
});

// JWT
const verifyToken = (req, res, next) => {
  const token = req.cookies.token;
  if (!token) return res.status(401).send("Unauthorized access");
  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) return res.status(403).send("Forbidden");
    req.user = decoded;
    next();
  });
};

async function run() {
  try {
    await client.connect();
    const db = client.db("volunteerdb");
    const volunteerCollection = db.collection("volunteers");
    const requestCollection = db.collection("volunteer_requests");

    app.post("/volunteer-posts", async (req, res) => {
      const postData = req.body;
      const result = await volunteerCollection.insertOne(postData);
      res.send({ success: true, insertedId: result.insertedId });
    });

    app.get("/volunteer-posts", async (req, res) => {
      const search = req.query.search || "";
      const query = {
        title: { $regex: search, $options: "i" },
      };
      const result = await volunteerCollection.find(query).toArray();
      res.send(result);
    });

    app.get("/volunteer-posts/upcoming", async (req, res) => {
      const result = await volunteerCollection
        .find({})
        .sort({ deadline: 1 })
        .limit(6)
        .toArray();
      res.send(result);
    });

    app.get("/volunteer-posts/:id", async (req, res) => {
      const id = req.params.id;
      const post = await volunteerCollection.findOne({ _id: new ObjectId(id) });
      res.send(post);
    });

    app.put("/volunteer-posts/:id", async (req, res) => {
      const id = req.params.id;
      const updatedPost = req.body;
      const result = await volunteerCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: updatedPost }
      );
      res.send(result);
    });

    app.delete("/volunteer-posts/:id", async (req, res) => {
      const id = req.params.id;
      const result = await volunteerCollection.deleteOne({
        _id: new ObjectId(id),
      });
      res.send(result);
    });

    app.post("/volunteer-requests", async (req, res) => {
      const request = req.body;
      // console.log(req.body)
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

    app.get("/my-posts", async (req, res) => {
      const email = req.query.email;
      if (!email) {
        return res
          .status(400)
          .json({ success: false, message: "Email is required" });
      }

      try {
        const result = await volunteerCollection
          .find({ organizerEmail: email })
          .toArray();
        res.send(result);
      } catch (error) {
        res.status(500).json({ success: false, message: error.message });
      }
    });

    app.get("/my-requests", async (req, res) => {
      const email = req.query.email;
      if (!email) {
        return res
          .status(400)
          .json({ success: false, message: "Email is required" });
      }

      try {
        const result = await requestCollection
          .find({ volunteerEmail: email })
          .toArray();
        res.send(result);
      } catch (error) {
        res.status(500).json({ success: false, message: error.message });
      }
    });

    app.delete("/volunteer-requests/:id", async (req, res) => {
      const id = req.params.id;

      try {
        const result = await requestCollection.deleteOne({ _id: id }); // string _id
        if (result.deletedCount === 1) {
          res.send({ success: true, deletedCount: 1 });
        } else {
          res.send({ success: false, deletedCount: 0 });
        }
      } catch (error) {
        res.status(500).send({ success: false, message: error.message });
      }
    });

    //
    app.post("/logout", (req, res) => {
      res.clearCookie("token", {
        httpOnly: true,
        secure: true,
        sameSite: "None",
      });
      res.send({ success: true, message: "Logged out successfully" });
    });

    await db.command({ ping: 1 });
    console.log(" Successfully connected to MongoDB!");
  } finally {
    // optional: await client.close();
  }
}

run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Volunteer Management System Running");
});

app.listen(port, () => {
  console.log(` Server listening on port ${port}`);
});
