// ===== הגדרות האפליקציה =====
// כל עוד השדות של Firebase ריקים, האפליקציה רצה ב"מצב הדגמה":
// הכול עובד על המכשיר בלבד, בלי כניסה אמיתית ובלי שמירה.
// ההוראות למילוי נמצאות בקובץ "הוראות הקמה.md".

export const CONFIG = {
  appName: "משפחה טוק",

  // כתובת הג'ימייל של מנהל המשפחה (מי שמאשר מצטרפים חדשים).
  // חייבת להיות זהה לכתובת שבקובץ firestore.rules
  adminEmail: "",

  // מתוך Firebase: Project settings > Your apps > Web app
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    appId: "",
  },

  // מתוך Cloudinary: שם הענן (Cloud name) ושם ה-Upload preset מסוג Unsigned
  cloudinary: {
    cloudName: "",
    uploadPreset: "",
    // true אחרי שהגדרת ב-preset דחיסה בזמן ההעלאה (ראה "הוראות הקמה").
    // כך נשמר בענן רק עותק קל אחד של כל סרטון, ונכנסים פי כמה יותר סרטונים.
    compressOnUpload: false,
  },

  maxVideoMB: 100, // המגבלה של התוכנית החינמית ב-Cloudinary
  maxCaption: 150,
  maxSavedVideos: 60, // כמה סרטונים שנצפו נשמרים בזיכרון של כל טלפון
};

export const DEMO = !CONFIG.firebase.apiKey;
