# MERN Chat App

A chat app built with MongoDB, Express, React, Node.js, and Socket.IO.


## Features

- Create an account and sign in with a username and password.
- Sign in with Google using a verified Google account.
- View other registered users and start a conversation.
- Create named group chats with other registered users and send text, image, and file messages in real time.
- Save messages in MongoDB and deliver them in real time when the recipient is online.
- Log out and sign in again later.

## Setup

You need Node.js and a MongoDB database (local or hosted).

1. In `server`, install dependencies and create a `.env` file:                                                                                                                                                                                                                                     

   ```text
   MONGO_URL=your_mongodb_connection_string
   JWT_SECRET=your_random_secret_of_at_least_32_bytes
   PORT=5000
   CLIENT_URL=http://localhost:3000
   GOOGLE_CLIENT_ID=your_google_oauth_client_id
   GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
   ```

   Generate a strong JWT secret with:

   ```shell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Keep this secret private and use the same value across all server instances.
   If the server is behind a trusted reverse proxy, set `TRUST_PROXY_HOPS` to
   the exact number of proxy hops so authentication rate limits use the real
   client IP.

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

Existing users need to sign in again after this update to receive an
authentication token. Existing one-to-one messages remain in MongoDB.


