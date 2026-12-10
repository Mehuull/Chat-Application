// const APP_HOST = "http://localhost:5000";

// export default APP_HOST.replace(/\/$/, "");
const APP_HOST =
  process.env.REACT_APP_APP_ENV === "prod"
    ? "https://chat-application-delta-gules.vercel.app/"
    : "http://localhost:5000";

export default APP_HOST.replace(/\/$/, "");
