import APP_HOST from "../configs/envVariables";
//auth routes : 
export const registerRoute = `${APP_HOST}/api/auth/register`
export const loginRoute = `${APP_HOST}/api/auth/login`
export const googleLoginRoute = `${APP_HOST}/api/auth/google`
export const googleConfigRoute = `${APP_HOST}/api/auth/google/config`
export const allUsersRoute = `${APP_HOST}/api/auth/allusers`

//message routes :
export const sendMessageRoute = `${APP_HOST}/api/messages/addmessage`
export const uploadMessageAttachmentRoute = `${APP_HOST}/api/messages/upload`
export const getMessageRoute = `${APP_HOST}/api/messages/getmessage`
export const unreadSendersRoute = `${APP_HOST}/api/messages/unread`
export const markMessagesReadRoute = `${APP_HOST}/api/messages/read`
export const editMessageRoute = `${APP_HOST}/api/messages/edit`
export const deleteMessagesRoute = `${APP_HOST}/api/messages/delete`
export const markReadRoute = `${APP_HOST}/api/messages/markread`

// group routes :
export const groupsRoute = `${APP_HOST}/api/groups`