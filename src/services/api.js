import axios from 'axios';

const API = {
  // ===========================================
  // INITIAL APIs
  // ===========================================
  // Start Hardware Test (called first for each gateway)
  startTest: (ip, rsn) => 
    axios.post(`http://${ip}:8001/startTest`, { rsn }),

  // Test Command (for LED testing on port 3000)
  testCommand: (ip, colour) => 
    axios.post(`http://${ip}:3000/testCommand`, {
      cmd_type: 'iot',
      kind: 'test',
      type: 'gpio_led',
      colour: colour
    }, { responseType: 'text' }),

  // ===========================================
  // LED APIS
  // ===========================================
  ledCheck: (ip, greenArray, redArray) => 
    axios.post(`http://${ip}:8001/ledCheck`, { G: greenArray, R: redArray }),

  // ===========================================
  // WATCHDOG APIS
  // ===========================================
  watchDogCheck: (ip, type) => 
    axios.post(`http://${ip}:8001/watchDogCheck`, { check: type }),

  watchDogStatus: (ip, powerOn, reset) => 
    axios.post(`http://${ip}:8001/watchDogCheckStatus`, { powerOn, reset }),

  // ===========================================
  // RTC APIS
  // ===========================================
  rtcCheck: (ip, online, offline) => 
    axios.post(`http://${ip}:8001/rtcCheck`, { 
      rtc_online: online, 
      rtc_offline: offline 
    }),

  rtcStatus: (ip, onlineTime, offlineTime) => 
    axios.post(`http://${ip}:8001/rtcCheckStatus`, {
      rtc_online_time: onlineTime,
      rtc_offline_time: offlineTime,
      rtc_online_check: true,
      rtc_offline_check: true
    }),

  // ===========================================
  // RESET BUTTON API
  // ===========================================
  resetButtonCheck: (ip, status) => 
    axios.post(`http://${ip}:8001/resetButtonCheckStatus`, { status }),

  // ===========================================
  // NEW APIS (CERTIFICATE & CE)
  // ===========================================
  generateLocalCert: (ip) => 
    axios.post(`http://${ip}:8001/generateLocalCert`, { azureStatus: 1 }),

  ceValidate: (ip) => 
    axios.post(`http://${ip}:8001/CEValidate`, { validate: 1 }),

  // ===========================================
  // SIM/HOLOGRAM APIS
  // ===========================================
  simDetails: (ip) => 
    axios.post(`http://${ip}:3000/testCommand`, {
      cmd_type: 'iot',
      kind: 'test',
      type: 'simDetails'
    }),

  hologramStatus: (ip, status, iccid) => 
    axios.post(`http://${ip}:8001/HologramCheckStatus`, { 
      status, 
      data: { iccid } 
    }),

  // ===========================================
  // REPORT API
  // ===========================================
  sendReport: (ip, email, gatewayData) => 
    axios.post(`http://${ip}:8001/sendReportToServer`, {
      state: true,
      user_id: email,
      gatewayData
    })
};

export default API;