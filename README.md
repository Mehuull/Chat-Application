# MERN Chat App

A simple one-to-one chat app built with MongoDB, Express, React, Node.js, and Socket.IO.


## Features

- Create an account and sign in with a username and password.
- View other registered users and start a conversation.
- Save messages in MongoDB and deliver them in real time when the recipient is online.
- Log out and sign in again later.

## Setup

You need Node.js and a MongoDB database (local or hosted).

1. In `server`, install dependencies and create a `.env` file:                                                                                                                                                                                                                                     

   ```text
   MONGO_URL=your_mongodb_connection_string
   PORT=5000
   CLIENT_URL=http://localhost:3000
   ```

2. Start the server:

   ```shell
   cd server
   npm install
   npm start
   ```

3. In a second terminal, install and start the client:

   ```shell
   cd client
   npm install
   npm start
   ```

4. Open [http://localhost:3000](http://localhost:3000), create an account, and sign in.


