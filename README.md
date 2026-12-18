# MERN Chat App

A simple one-to-one chat app built with MongoDB, Express, React, Node.js, and Socket.IO.


## Features

- Create an account and sign in with a username and password.
- Sign in with Google using a verified Google account.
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
   GOOGLE_CLIENT_ID=your_google_oauth_client_id
   GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
   ```

   In Google Cloud Console, create a **Web application** OAuth client. Add the
   exact frontend origin (scheme, hostname, and port, with no path) to
   **Authorized JavaScript origins**. For local development, add both
   `http://localhost` and `http://localhost:3000`. Add each frontend origin to
   **Authorized redirect URIs** too; the popup code flow uses that origin when
   the server exchanges the authorization code. Set `CLIENT_URL` to your
   frontend origin and keep both OAuth credentials on the server. The client
   secret is used only for the server-side authorization-code exchange and is
   never sent to the browser.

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


