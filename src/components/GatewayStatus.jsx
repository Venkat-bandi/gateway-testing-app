import React, { useState, useEffect } from 'react';
import API from '../services/api';
import '../styles/GatewayStatus.css';

const GatewayStatus = ({ initialGateways = [] }) => {
  const [gateways, setGateways] = useState([]);
  const [batchStats, setBatchStats] = useState({ total: 0, successful: 0, failed: 0, completed: false });
  const [showSummary, setShowSummary] = useState(false);
  const ledOptions = ['led1', 'led2', 'led3', 'led4'];

  // Initialize gateways
  useEffect(() => {
    if (initialGateways.length > 0) {
      setGateways(initialGateways.map((g, index) => ({
        ...g,
        id: index,
        gatewayName: g.gatewayName || `Gateway ${index + 1}`,
        ip: g.ip || '',
        rsn: g.rsn || '',
        
        // LED states
        redLedArray: [0,0,0,0],
        greenLedArray: [0,0,0,0],
        redTested: false,
        greenTested: false,
        ledCheckPassed: false,
        
        // Watchdog states
        powerOnInProgress: false,
        powerOnTime: 60,
        powerOnCompleted: false,
        showRebootCheck: false,
        rebootStatusPowerOn: null,
        powerOnReboot: null,
        resetInProgress: false,
        resetOnTime: 60,
        resetCompleted: false,
        showRebootCheckReset: false,
        rebootStatusReset: null,
        resetReboot: null,
        enableReset: false,
        enableWatchdog: false,
        watchdogPassed: null,
        bothRebootQuestionsAnswered: false,
        
        // RTC states
        rtcOnlineInProgress: false,
        rtcOnlineCompleted: false,
        rtcOnlineTimeStr: '',
        rtcOfflineInProgress: false,
        rtcOfflineCompleted: false,
        rtcOfflineTimeStr: '',
        showRtcRemovePowerPopup: false,
        showRtcConnectPowerPopup: false,
        rtcGuidedInProgress: false,
        rtcFirstSecs: 10,
        rtcSecondSecs: 60,
        enableRtcCheck: false,
        enableRtcOffline: false,
        rtcPassed: false,
        
        // Reset button check states
        enableResetButtonCheck: false,
        resetButtonPassed: false,
        showResetPopup: false,
        goInProgress: false,
        remainingTime: 60,
        showGatewayRebootQuestion: false,
        gatewayRebootStatus: null,
        gatewayRebootValidateInProgress: false,
        
        // Send report states
        showSendServerReport: false,
        testerEmail: '',
        showReportPopup: false,
        reportMessage: '',
        
        // SIM check states
        showSimCheckSection: false,
        simInProgress: false,
        simPassed: null,
        simMessage: '',
        simIccid: '',
        simStatusPosted: false,
        simNextInProgress: false,
        simCountdownSeconds: 60,
        
        // Final states
        finalReportSent: false,
        isWaitingForResponse: false,
        statusCode: 200,
        message: 'Ready',
        failedTests: [],
        flag: false,
        
        // Popup states
        showCertFlashingPopup: false,
        showCEValidatePopup: false,
        showLedBlinkingPopup: false,
        showRemoveEthernetPopup: false,
        showApiResponsePopup: false,
        gatewayPopupMessage: '',
        gatewayPopupAction: '',
        gatewayOkEnabled: true,
        removeEthernetTimer: 120,
        
        // API responses
        certResponse: null,
        ceValidateResponse: null,
        
        // Start test data from API
        startTestData: null,
        
        // Retry counters
        retryCount: { generateCert: 0, ceValidate: 0, sendReport: 0, startTest: 0 },
        
        // Failure tracking
        failed: false,
        failedStep: null,
        exitRequested: false
      })));
      
      setBatchStats({ total: initialGateways.length, successful: 0, failed: 0, completed: false });
    }
  }, [initialGateways]);

  // ===========================================
  // STEP 0: START TEST for all gateways (PARALLEL)
  // ===========================================
  useEffect(() => {
    const startAllTests = async () => {
      if (gateways.length === 0) return;
      
      const testPromises = gateways.map(async (gateway) => {
        updateGateway(gateway.id, { 
          statusCode: undefined,
          message: 'Starting test...',
          isWaitingForResponse: true 
        });
        
        try {
          console.log(`Calling startTest for Gateway at ${gateway.ip}`);
          const response = await API.startTest(gateway.ip, gateway.rsn);
          console.log(`startTest response for ${gateway.ip}:`, response.data);
          
          const testReport = response.data?.test_report || {};
          
          updateGateway(gateway.id, {
            statusCode: 200,
            message: response.data?.message || 'Test started',
            isWaitingForResponse: false,
            startTestData: {
              wifi_details: testReport.wifi_details,
              wifi_mac_address: testReport.wifi_mac_address,
              ble_mac_id: testReport.ble_mac_id,
              ble_details: testReport.ble_details,
              wifi_check: testReport.wifi_check,
              ble_check: testReport.ble_check,
              ethernet_details: testReport.ethernet_details,
              ethernet_mac_address: testReport.ethernet_mac_address,
              ethernet_check: testReport.ethernet_check,
              zigbee_details: testReport.zigbee_details,
              zigbee_controller_macid: testReport.zigbee_controller_macid,
              zigbee_check: testReport.zigbee_check,
              zwave_details: testReport.zwave_details,
              zwave_check: testReport.zwave_check,
              zwave_reset: testReport.zwave_reset,
              zwave_region: testReport.zwave_region,
              zigbeeReset: testReport.zigbeeReset,
              watchdog_chip_check_details: testReport.watchdog_chip_check_details,
              watchdog_chip_check: testReport.watchdog_chip_check,
              processor_id: testReport.processor_id
            }
          });
          
        } catch (error) {
          console.error(`startTest failed for ${gateway.ip}:`, error);
          const current = gateways.find(g => g.id === gateway.id);
          const currentRetries = current?.retryCount?.startTest || 0;
          
          if (currentRetries < 2) {
            updateGateway(gateway.id, {
              statusCode: error.response?.status || 500,
              message: `Start test failed. Retry ${currentRetries + 1}/3...`,
              isWaitingForResponse: false,
              retryCount: { ...current.retryCount, startTest: currentRetries + 1 }
            });
            showGatewayPopup(gateway.id, `Start test failed: ${error.response?.data?.message || 'Please check gateway connection'}\n\nClick OK to retry (${currentRetries + 1}/3)`, 'startTestRetry');
          } else {
            updateGateway(gateway.id, {
              statusCode: error.response?.status || 500,
              message: error.response?.data?.message || 'Failed to start test after 3 attempts',
              isWaitingForResponse: false,
              failed: true,
              failedStep: 'Start Test',
              exitRequested: true
            });
            showGatewayPopup(gateway.id, 'Failed to start test after 3 attempts. Gateway exited.', 'error');
          }
        }
      });
      
      await Promise.all(testPromises);
    };
    
    startAllTests();
  }, [gateways.length]);

  useEffect(() => {
    const allDone = gateways.every(g => g.finalReportSent || g.exitRequested);
    if (allDone && gateways.length > 0) {
      const successful = gateways.filter(g => g.finalReportSent).length;
      const failed = gateways.filter(g => g.exitRequested).length;
      setBatchStats({ total: gateways.length, successful, failed, completed: true });
      
      console.log('All gateways completed - summary available but not shown automatically');
    }
  }, [gateways]);

  const updateGateway = (id, updates) => {
    setGateways(prev => prev.map(g => g.id === id ? { ...g, ...updates } : g));
  };

  const showGatewayPopup = (id, message, action, okEnabled = true) => {
    updateGateway(id, {
      showApiResponsePopup: true,
      gatewayPopupMessage: message,
      gatewayPopupAction: action,
      gatewayOkEnabled: okEnabled
    });
  };

  const closeGatewayPopup = (id) => {
    updateGateway(id, {
      showApiResponsePopup: false,
      gatewayPopupAction: ''
    });
  };

  const getTimerText = (gateway) => {
    if (!gateway.removeEthernetTimer) return '';
    return gateway.removeEthernetTimer + 's';
  };

  const testLed = async (id, colour) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    updateGateway(id, { 
      isWaitingForResponse: true,
      ...(colour === 'red' ? { redTested: false } : { greenTested: false })
    });

    try {
      const response = await API.testCommand(gateway.ip, colour);
      updateGateway(id, {
        ...(colour === 'red' ? { redTested: true } : { greenTested: true }),
        isWaitingForResponse: false
      });
      showGatewayPopup(id, response.data, 'ledTest');
    } catch (error) {
      console.error('LED Test Failed:', error);
      updateGateway(id, {
        ...(colour === 'red' ? { redTested: false, redLedArray: [0,0,0,0] } : { greenTested: false, greenLedArray: [0,0,0,0] }),
        isWaitingForResponse: false
      });
      showGatewayPopup(id, 'LED Test Failed', 'ledTest');
    }
  };

  const setLedStatus = (id, color, index, value) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    if (color === 'red') {
      const newArray = [...(gateway.redLedArray || [0,0,0,0])];
      newArray[index] = value;
      updateGateway(id, { redLedArray: newArray });
    } else {
      const newArray = [...(gateway.greenLedArray || [0,0,0,0])];
      newArray[index] = value;
      updateGateway(id, { greenLedArray: newArray });
    }
  };

  const validateLeds = async (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;
    
    if (!gateway.greenLedArray || !gateway.redLedArray) {
      showGatewayPopup(id, 'Please test both LED sets first', 'error');
      return;
    }

    updateGateway(id, { isWaitingForResponse: true });

    try {
      const response = await API.ledCheck(gateway.ip, gateway.greenLedArray, gateway.redLedArray);
      updateGateway(id, {
        greenLedArray: response.data.G,
        redLedArray: response.data.R,
        ledCheckPassed: response.data.success,
        statusCode: 200,
        message: response.data.message,
        isWaitingForResponse: false
      });
      showGatewayPopup(id, response.data.message, 'ledCheck');
    } catch (error) {
      console.error('LED Check Failed:', error);
      updateGateway(id, {
        statusCode: error.response?.status || 500,
        message: error.response?.data?.message || 'LED Check Failed',
        ledCheckPassed: false,
        isWaitingForResponse: false
      });
      showGatewayPopup(id, gateway.message, 'ledCheck');
    }
  };

  const powerOn = (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    updateGateway(id, { powerOnInProgress: true, powerOnTime: 60 });
    
    let timeLeft = 60;
    const timer = setInterval(() => {
      timeLeft = timeLeft - 1;
      updateGateway(id, { powerOnTime: timeLeft });
      
      if (timeLeft <= 0) {
        clearInterval(timer);
        updateGateway(id, {
          powerOnInProgress: false,
          powerOnCompleted: true,
          showRebootCheck: true,
          enableReset: true
        });
      }
    }, 1000);

    API.watchDogCheck(gateway.ip, 'powerOn').catch(err => console.error('Power On API failed:', err));
  };

  const reset = (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    updateGateway(id, { resetInProgress: true, resetOnTime: 60 });
    
    let timeLeft = 60;
    const timer = setInterval(() => {
      timeLeft = timeLeft - 1;
      updateGateway(id, { resetOnTime: timeLeft });
      
      if (timeLeft <= 0) {
        clearInterval(timer);
        updateGateway(id, {
          resetInProgress: false,
          resetCompleted: true,
          showRebootCheckReset: true
        });
      }
    }, 1000);

    API.watchDogCheck(gateway.ip, 'reset').catch(err => console.error('Reset API failed:', err));
  };

  const setRebootStatus = (id, type, value) => {
    setGateways(prev => 
      prev.map(g => {
        if (g.id !== id) return g;

        let updatedGateway = { ...g };
        
        if (type === 'powerOn') {
          updatedGateway = {
            ...g,
            rebootStatusPowerOn: value ? 'yes' : 'no',
            powerOnReboot: value,
            enableReset: true,
          };
        } else {
          updatedGateway = {
            ...g,
            rebootStatusReset: value ? 'yes' : 'no',
            resetReboot: value
          };
        }

        const powerOnAnswered = updatedGateway.powerOnReboot !== null;
        const resetAnswered = updatedGateway.resetReboot !== null;
        const bothAnswered = powerOnAnswered && resetAnswered;

        if (bothAnswered) {
          updatedGateway.enableWatchdog = true;
          updatedGateway.bothRebootQuestionsAnswered = true;
        }

        return updatedGateway;
      })
    );
  };

  const performWatchdogCheck = async (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    updateGateway(id, { isWaitingForResponse: true });

    try {
      const response = await API.watchDogStatus(gateway.ip, gateway.powerOnReboot, gateway.resetReboot);
      console.log('Watchdog Check Response:', response.data);
      
      updateGateway(id, {
        watchdogPassed: true,
        enableRtcCheck: true,
        enableWatchdog: false,
        message: 'Watchdog Check Successful',
        isWaitingForResponse: false
      });
      
      showGatewayPopup(id, response.data?.message || 'Watchdog Check Successful', 'watchdog');
    } catch (error) {
      console.error('Watchdog Check Failed:', error);
      updateGateway(id, {
        watchdogPassed: false,
        message: 'Watchdog Check Failed',
        isWaitingForResponse: false
      });
      showGatewayPopup(id, error.response?.data?.message || 'Watchdog Check Failed', 'watchdog');
    }
  };

  const rtcOnline = async (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    updateGateway(id, { rtcOnlineInProgress: true, rtcOnlineCompleted: true, isWaitingForResponse: true });

    try {
      const response = await API.rtcCheck(gateway.ip, true, false);
      updateGateway(id, { isWaitingForResponse: false });

      if (response.data?.status?.toLowerCase() === 'success') {
        updateGateway(id, {
          rtcOnlineTimeStr: response.data?.data?.rtc_online_time || '',
          rtcOnlineInProgress: false,
          showRtcRemovePowerPopup: true,
          rtcGuidedInProgress: false,
          enableRtcOffline: false
        });
      } else {
        showGatewayPopup(id, response.data?.message || 'RTC ONLINE Check Failed', 'error');
        updateGateway(id, { rtcOnlineInProgress: false, message: 'RTC check failed' });
      }
    } catch (error) {
      console.error('RTC Online Failed:', error);
      updateGateway(id, { isWaitingForResponse: false, rtcOnlineInProgress: false, message: 'RTC check failed' });
      showGatewayPopup(id, error.response?.data?.message || 'RTC ONLINE Check Failed', 'error');
    }
  };

  const startRtcRemovePowerCountdown = (id) => {
    updateGateway(id, { showRtcRemovePowerPopup: false, rtcGuidedInProgress: true, rtcFirstSecs: 10 });

    let timeLeft = 10;
    const timer = setInterval(() => {
      timeLeft = timeLeft - 1;
      updateGateway(id, { rtcFirstSecs: timeLeft });
      
      if (timeLeft <= 0) {
        clearInterval(timer);
        updateGateway(id, { rtcGuidedInProgress: false, showRtcConnectPowerPopup: true });
      }
    }, 1000);
  };

  const startRtcConnectPowerCountdown = (id) => {
    updateGateway(id, { showRtcConnectPowerPopup: false, rtcGuidedInProgress: true, rtcSecondSecs: 60 });

    let timeLeft = 60;
    const timer = setInterval(() => {
      timeLeft = timeLeft - 1;
      updateGateway(id, { rtcSecondSecs: timeLeft });
      
      if (timeLeft <= 0) {
        clearInterval(timer);
        updateGateway(id, { rtcGuidedInProgress: false, enableRtcOffline: true });
      }
    }, 1000);
  };

  const rtcOffline = async (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    updateGateway(id, { rtcOfflineInProgress: true, rtcOfflineCompleted: true, isWaitingForResponse: true });

    try {
      const response = await API.rtcCheck(gateway.ip, false, true);
      updateGateway(id, { isWaitingForResponse: false });

      if (response.data?.status?.toLowerCase() === 'success') {
        const offlineTime = response.data?.data?.rtc_offline_time || '';
        updateGateway(id, { rtcOfflineTimeStr: offlineTime });

        const diffSec = getDiffSeconds(gateway.rtcOnlineTimeStr, offlineTime);
        if (diffSec !== null && diffSec > 40) {
          showGatewayPopup(id, 'RTC Check Passed', 'rtcCheck');
          updateGateway(id, { 
            rtcPassed: true, 
            rtcOfflineInProgress: false 
          });
        } else {
          showGatewayPopup(id, 'RTC Check Failed - Time difference too low', 'rtcCheck');
          updateGateway(id, { 
            rtcPassed: false, 
            message: 'RTC check failed - time difference too low', 
            rtcOfflineInProgress: false 
          });
        }
      } else {
        showGatewayPopup(id, response.data?.message || 'RTC OFFLINE Check Failed', 'error');
        updateGateway(id, { rtcOfflineInProgress: false, message: 'RTC check failed' });
      }
    } catch (error) {
      console.error('RTC Offline Failed:', error);
      updateGateway(id, { isWaitingForResponse: false, rtcOfflineInProgress: false, message: 'RTC check failed' });
      showGatewayPopup(id, error.response?.data?.message || 'RTC OFFLINE Check Failed', 'error');
    }
  };

  const getDiffSeconds = (onlineStr, offlineStr) => {
    if (!onlineStr || !offlineStr) return null;
    const parse = (s) => {
      const m = s.trim().match(/^(\d{1,2})-(\d{1,2})-(\d{4})\s+(\d{1,2}):(\d{1,2}):(\d{1,2})$/);
      if (!m) return null;
      const [_, dd, mm, yyyy, HH, MM, SS] = m;
      return new Date(Number(yyyy), Number(mm) - 1, Number(dd), Number(HH), Number(MM), Number(SS)).getTime();
    };
    const t1 = parse(onlineStr);
    const t2 = parse(offlineStr);
    return (t1 && t2) ? Math.floor((t2 - t1) / 1000) : null;
  };

  const performRtcCheck = async (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway || !gateway.rtcPassed) return;

    updateGateway(id, { isWaitingForResponse: true });

    try {
      const response = await API.rtcStatus(gateway.ip, gateway.rtcOnlineTimeStr, gateway.rtcOfflineTimeStr);
      updateGateway(id, { isWaitingForResponse: false });

      if (response.data?.status?.toLowerCase() === 'success') {
        showGatewayPopup(id, response.data?.message || 'RTC Check Successful', 'rtcCheck');
        updateGateway(id, { 
          message: 'RTC check successful',
          enableResetButtonCheck: true,
          enableRtcCheck: false,
          rtcPassed: true,
          rtcOnlineInProgress: false,
          rtcOfflineInProgress: false,
          showRtcRemovePowerPopup: false,
          showRtcConnectPowerPopup: false,
          rtcGuidedInProgress: false
        });
        console.log(`Gateway ${id}: Moving to Reset Button Check`);
      } else {
        showGatewayPopup(id, response.data?.message || 'RTC Check Failed', 'rtcCheck');
        updateGateway(id, { 
          message: 'RTC check failed',
          enableResetButtonCheck: false,
          enableRtcCheck: true
        });
      }
    } catch (error) {
      console.error('RTC Check Failed:', error);
      updateGateway(id, { isWaitingForResponse: false });
      showGatewayPopup(id, error.response?.data?.message || 'RTC Check Failed', 'error');
      updateGateway(id, { 
        message: 'RTC check failed',
        enableResetButtonCheck: false,
        enableRtcCheck: true
      });
    }
  };

  const showResetButtonPopup = (id) => {
    updateGateway(id, { showResetPopup: true });
  };

  const nextAfterReset = (id) => {
    updateGateway(id, { remainingTime: 60, showResetPopup: false, goInProgress: true });

    let timeLeft = 60;
    const interval = setInterval(() => {
      timeLeft = timeLeft - 1;
      updateGateway(id, { remainingTime: timeLeft });
      
      if (timeLeft <= 0) {
        clearInterval(interval);
        updateGateway(id, {
          isLoading: false,
          showResetPopup: false,
          showGatewayRebootQuestion: true,
          goInProgress: false
        });
      }
    }, 1000);
  };

  const validateGatewayReboot = async (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway || !gateway.gatewayRebootStatus) return;

    updateGateway(id, { gatewayRebootValidateInProgress: true, isWaitingForResponse: true });

    try {
      const response = await API.resetButtonCheck(gateway.ip, gateway.gatewayRebootStatus === 'yes');
      console.log('Reset Button Check Response:', response.data);
      updateGateway(id, { 
        isWaitingForResponse: false, 
        resetButtonPassed: true,
        enableResetButtonCheck: false,
        showGatewayRebootQuestion: false
      });
      showCertFlashingPopup(id);
    } catch (error) {
      console.error('Reset Button Check API Failed:', error);
      showGatewayPopup(id, 'Reset Button Status Check Failed', 'error');
      updateGateway(id, {
        resetButtonPassed: false,
        gatewayRebootValidateInProgress: false,
        message: 'Reset Button Check Failed',
        isWaitingForResponse: false
      });
    }
  };

  const showCertFlashingPopup = (id) => {
    updateGateway(id, {
      showCertFlashingPopup: true,
      gatewayPopupMessage: 'Click OK to start Certificate Flashing',
      gatewayOkEnabled: true,
      gatewayPopupAction: 'certFlashing'
    });
  };

  const handleCertFlashingOk = (id) => {
    updateGateway(id, { showCertFlashingPopup: false });
    callGenerateLocalCert(id);
  };

  const callGenerateLocalCert = async (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    console.log('Calling generateLocalCert API...');
    updateGateway(id, { isWaitingForResponse: true });

    try {
      const response = await API.generateLocalCert(gateway.ip);
      console.log('Generate Local Cert Response:', response.data);
      updateGateway(id, { certResponse: response.data, isWaitingForResponse: false });
      
      const message = response.data?.message || 'SE Certificates Flashed Successfully';
      showGatewayPopup(id, message, 'certSuccess');
      
      setTimeout(() => showCEValidatePopup(id), 500);
      updateGateway(id, { retryCount: { ...gateway.retryCount, generateCert: 0 } });
      
    } catch (error) {
      console.error('Generate Local Cert Failed:', error);
      const current = gateways.find(g => g.id === id);
      const currentRetries = current?.retryCount?.generateCert || 0;
      
      if (currentRetries < 2) {
        updateGateway(id, {
          certResponse: { status: 'error', message: error.response?.data?.message || 'SE Certificate Flashing Failed' },
          isWaitingForResponse: false,
          retryCount: { ...current.retryCount, generateCert: currentRetries + 1 }
        });
        const errorMsg = error.response?.data?.message || 'SE Certificate Flashing Failed';
        showGatewayPopup(id, errorMsg + '\n\nClick OK to try again', 'certFlashingRetry');
      } else {
        updateGateway(id, {
          certResponse: { status: 'error', message: 'Failed after 3 attempts' },
          isWaitingForResponse: false,
          failed: true,
          failedStep: 'Certificate Flashing',
        });
        showGatewayPopup(id, 'Certificate Flashing failed after 3 attempts. Please return to dashboard and try again.', 'error');
      }
    }
  };

  const showCEValidatePopup = (id) => {
    updateGateway(id, {
      showCEValidatePopup: true,
      gatewayPopupMessage: 'Click OK to start CE Validation',
      gatewayOkEnabled: true,
      gatewayPopupAction: 'ceValidate'
    });
  };

  const handleCEValidateOk = (id) => {
    updateGateway(id, { showCEValidatePopup: false });
    callCEValidate(id);
  };

  const callCEValidate = async (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    console.log('Calling CEValidate API...');
    updateGateway(id, { isWaitingForResponse: true });

    try {
      const response = await API.ceValidate(gateway.ip);
      console.log('CE Validate Response:', response.data);
      updateGateway(id, { ceValidateResponse: response.data, isWaitingForResponse: false });
      
      const message = response.data?.message || 'CE Validation Successful';
      showGatewayPopup(id, message, 'ceSuccess');
      updateGateway(id, { 
        showSendServerReport: true,
        gatewayRebootValidateInProgress: false,
        showCertFlashingPopup: false,
        showCEValidatePopup: false
      });
      updateGateway(id, { retryCount: { ...gateway.retryCount, ceValidate: 0 } });
      
    } catch (error) {
      console.error('CE Validate Failed:', error);
      const current = gateways.find(g => g.id === id);
      const currentRetries = current?.retryCount?.ceValidate || 0;
      
      if (currentRetries < 2) {
        updateGateway(id, {
          ceValidateResponse: { status: 'error', message: error.response?.data?.message || 'CE Validation Failed' },
          isWaitingForResponse: false,
          retryCount: { ...current.retryCount, ceValidate: currentRetries + 1 }
        });
        const errorMsg = error.response?.data?.message || 'CE Validation Failed';
        showGatewayPopup(id, errorMsg + '\n\nClick OK to try again', 'ceValidateRetry');
      } else {
        updateGateway(id, {
          ceValidateResponse: { status: 'error', message: 'Failed after 3 attempts' },
          isWaitingForResponse: false,
          failed: true,
          failedStep: 'CE Validation',
        });
        showGatewayPopup(id, 'CE Validation failed after 3 attempts. Please return to dashboard and try again.', 'error');
      }
    }
  };

  const sendServerReport = async (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    if (!gateway.testerEmail || !gateway.testerEmail.trim()) {
      showGatewayPopup(id, 'Please enter your email before sending report.', 'error');
      return;
    }
    
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(gateway.testerEmail.trim())) {
      showGatewayPopup(id, 'Please enter a valid email address.', 'error');
      return;
    }

    let greenArray = gateway.greenLedArray || [0,0,0,0];
    let redArray = gateway.redLedArray || [0,0,0,0];
    
    if (gateway.ledCheckPassed) {
      if (greenArray.every(v => v === 0)) greenArray = [1,1,1,1];
      if (redArray.every(v => v === 0)) redArray = [1,1,1,1];
    }

    const ledCheckDetails = `Green-LED1 : ${greenArray[0] === 1 ? 'true' : 'false'}, ` +
      `Green-LED2 : ${greenArray[1] === 1 ? 'true' : 'false'}, ` +
      `Green-LED3 : ${greenArray[2] === 1 ? 'true' : 'false'}, ` +
      `Green-LED4 : ${greenArray[3] === 1 ? 'true' : 'false'}, ` +
      `Red-LED1 : ${redArray[0] === 1 ? 'true' : 'false'}, ` +
      `Red-LED2 : ${redArray[1] === 1 ? 'true' : 'false'}, ` +
      `Red-LED3 : ${redArray[2] === 1 ? 'true' : 'false'}, ` +
      `Red-LED4 : ${redArray[3] === 1 ? 'true' : 'false'}`;

    const allLedsGreen = greenArray.every(v => v === 1);
    const allLedsRed = redArray.every(v => v === 1);
    const ledCheckPassed = allLedsGreen && allLedsRed;

    const testData = gateway.startTestData || {};

    const reportData = {
      start: Date.now() - (30 * 60 * 1000),
      end: Date.now(),
      hub_id: testData.wifi_mac_address || "",
      user_id: gateway.testerEmail.trim(),
      pcb_no: gateway.rsn,
      state: true,
      mac_id: testData.wifi_mac_address || "",
      data: {
        cert_response: gateway.certResponse || null,
        ce_validate_response: gateway.ceValidateResponse || null,
        led_check: ledCheckPassed ? "true" : "false",
        led_check_details: ledCheckDetails,
        wifi_check: testData.wifi_check || "",
        ble_check: testData.ble_check || "",
        ethernet_check: testData.ethernet_check || "",
        zwave_check: testData.zwave_check || "",
        zwave_reset: testData.zwave_reset || "",
        zwave_region: testData.zwave_region || "",
        watchdog_chip_check_details: testData.watchdog_chip_check_details || "",
        watchdog_chip_check: testData.watchdog_chip_check || "",
        hub_reset: gateway.resetButtonPassed ? "true" : "false",
        watch_dog_poweron_check: gateway.powerOnReboot ? "true" : "false",
        watch_dog_reset_check: gateway.resetReboot ? "true" : "false",
        rtc_online_check: gateway.rtcOnlineCompleted ? "true" : "false",
        rtc_offline_check: gateway.rtcOfflineCompleted ? "true" : "false",
        rtc_online_time: gateway.rtcOnlineTimeStr || "",
        rtc_offline_time: gateway.rtcOfflineTimeStr || "",
        reboot_check: gateway.resetButtonPassed ? "true" : "false",
        client: "SCE",
        password_reset_check: "true",
        processor_id: testData.processor_id || "",
        wifi_details: testData.wifi_details || "",
        ble_details: testData.ble_details || "",
        ethernet_details: testData.ethernet_details || "",
        zigbee_details: testData.zigbee_details ? (typeof testData.zigbee_details === 'string' ? JSON.parse(testData.zigbee_details) : testData.zigbee_details) : {},
        zwave_details: testData.zwave_details ? (typeof testData.zwave_details === 'string' ? JSON.parse(testData.zwave_details) : testData.zwave_details) : {}
      }
    };
    
    updateGateway(id, { isWaitingForResponse: true });

    try {
      const response = await API.sendReport(gateway.ip, gateway.testerEmail.trim(), reportData);
      console.log('Report sent:', response.data);
      
      updateGateway(id, {
        showReportPopup: true,
        reportMessage: `Device Test Report Sent to Server`,
        finalReportSent: true,
        showSendServerReport: false,
        isWaitingForResponse: false
      });
      
      showRemoveEthernetPopup(id);
      updateGateway(id, { retryCount: { ...gateway.retryCount, sendReport: 0 } });
      
    } catch (error) {
      console.error('Failed to send report:', error);
      const current = gateways.find(g => g.id === id);
      const currentRetries = current?.retryCount?.sendReport || 0;
      
      if (currentRetries < 2) {
        updateGateway(id, {
          showReportPopup: true,
          reportMessage: error.response?.data?.message || 'Failed to send report',
          isWaitingForResponse: false,
          retryCount: { ...current.retryCount, sendReport: currentRetries + 1 }
        });
        const errorMsg = error.response?.data?.message || 'Failed to send report';
        showGatewayPopup(id, errorMsg + '\n\nClick OK to try again', 'sendReportRetry');
      } else {
        updateGateway(id, {
          showReportPopup: true,
          reportMessage: 'Report failed after 3 attempts. Continuing to final steps...',
          isWaitingForResponse: false,
          failed: true,
          failedStep: 'Send Report'
        });
        
        showRemoveEthernetPopup(id);
      }
    }
  };

  const showRemoveEthernetPopup = (id) => {
    updateGateway(id, {
      showRemoveEthernetPopup: true,
      removeEthernetTimer: 120,
      gatewayPopupMessage: 'Please remove the ethernet and wait while gateway reboots'
    });

    let timeLeft = 120;
    const timer = setInterval(() => {
      timeLeft = timeLeft - 1;
      updateGateway(id, { removeEthernetTimer: timeLeft });
      
      if (timeLeft <= 0) {
        clearInterval(timer);
        updateGateway(id, { showRemoveEthernetPopup: false });
        showLedBlinkingPopup(id);
      }
    }, 1000);
  };

  const showLedBlinkingPopup = (id) => {
    updateGateway(id, {
      showLedBlinkingPopup: true,
      gatewayPopupMessage: 'Is Hub 3rd LED blinking Red?'
    });
  };

  const handleLedBlinkingAnswer = (id, answer) => {
    updateGateway(id, { showLedBlinkingPopup: false });

    if (answer) {
      showGatewayPopup(id, 'Testing Successful!', 'finalSuccess');
      updateGateway(id, { finalReportSent: true });
    } else {
      showGatewayPopup(id, 'OTA Process failed please restart the testing', 'finalFailure');
      updateGateway(id, { 
        failed: true, 
        failedStep: 'LED Blinking Check'
      });
    }
  };

  const startSimCountdown = (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway || gateway.simNextInProgress) return;

    updateGateway(id, { simNextInProgress: true, simCountdownSeconds: 60 });

    let timeLeft = 60;
    const timer = setInterval(() => {
      timeLeft = timeLeft - 1;
      updateGateway(id, { simCountdownSeconds: timeLeft });
      
      if (timeLeft <= 0) {
        clearInterval(timer);
        updateGateway(id, { simNextInProgress: false });
        startSimDetailsCheck(id);
      }
    }, 1000);
  };

  const startSimDetailsCheck = async (id) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    updateGateway(id, { simInProgress: true, isWaitingForResponse: true });

    try {
      const response = await API.simDetails(gateway.ip);
      const iccid = response.data?.data?.iccid || '';
      const passed = !!(response.data?.success && (response.data?.data?.Status === 1));
      
      updateGateway(id, {
        simIccid: iccid,
        simPassed: passed,
        simMessage: response.data?.message || (passed ? 'Hologram Check Passed!!' : 'Hologram Check Failed!!'),
        isWaitingForResponse: false
      });
      
      postHologramStatus(id, passed, iccid);
      
    } catch (error) {
      console.error('SIM Details Failed:', error);
      const iccid = error.response?.data?.data?.iccid || '';
      updateGateway(id, {
        simIccid: iccid,
        simPassed: false,
        simMessage: error.response?.data?.message || 'Hologram Check Failed!! Check the SIM',
        isWaitingForResponse: false
      });
      postHologramStatus(id, false, iccid);
    }
  };

  const postHologramStatus = async (id, status, iccid) => {
    const gateway = gateways.find(g => g.id === id);
    if (!gateway) return;

    updateGateway(id, { isWaitingForResponse: true });

    try {
      await API.hologramStatus(gateway.ip, status, iccid);
      updateGateway(id, {
        simStatusPosted: true,
        isWaitingForResponse: false,
        simInProgress: false,
        showSimCheckSection: true
      });
      
      setTimeout(() => {
        updateGateway(id, { showSimCheckSection: false, showSendServerReport: true });
      }, 3000);
      
    } catch (error) {
      console.error('Hologram Status Failed:', error);
      updateGateway(id, {
        simStatusPosted: false,
        isWaitingForResponse: false,
        simInProgress: false,
        showSimCheckSection: true,
        simMessage: error.response?.data?.message || 'Hologram Check Failed'
      });
    }
  };

  const resetForNextBatch = () => {
    setShowSummary(false);
    setGateways([]);
  };

  const handleGatewayPopupAction = (gateway) => {
    const action = gateway.gatewayPopupAction;
    closeGatewayPopup(gateway.id);
    
    if (action === 'certFlashing') handleCertFlashingOk(gateway.id);
    else if (action === 'ceValidate') handleCEValidateOk(gateway.id);
    else if (action === 'certFlashingRetry') showCertFlashingPopup(gateway.id);
    else if (action === 'ceValidateRetry') showCEValidatePopup(gateway.id);
    else if (action === 'sendReportRetry') sendServerReport(gateway.id);
    else if (action === 'startTestRetry') {
      const retryStartTest = async () => {
        const gw = gateways.find(g => g.id === gateway.id);
        if (!gw) return;
        
        updateGateway(gateway.id, { 
          statusCode: undefined,
          message: 'Retrying start test...',
          isWaitingForResponse: true 
        });
        
        try {
          const response = await API.startTest(gw.ip, gw.rsn);
          updateGateway(gateway.id, {
            statusCode: 200,
            message: response.data?.message || 'Test started',
            isWaitingForResponse: false
          });
        } catch (error) {
          console.error('Retry failed:', error);
          updateGateway(gateway.id, {
            statusCode: error.response?.status || 500,
            message: error.response?.data?.message || 'Failed to start test',
            isWaitingForResponse: false,
            failed: true,
            failedStep: 'Start Test',
            exitRequested: true
          });
        }
      };
      retryStartTest();
    }
    else if (action === 'exitBatch') setShowSummary(true);
  };

  return (
    <div className="container mt-4">
      <h2 className="text-center mb-4">Gateway Status</h2>

      {showSummary && (
        <div className="summary-popup">
          <div className="summary-content">
            <h3>Batch Complete!</h3>
            <p>Total Gateways: {batchStats.total}</p>
            <p className="text-success">✅ Successful: {batchStats.successful}</p>
            <p className="text-danger">❌ Failed: {batchStats.failed}</p>
            <button className="btn btn-primary" onClick={resetForNextBatch}>
              Start Next Batch
            </button>
          </div>
        </div>
      )}

      <div className="gateway-grid">
        {gateways.map((gateway) => (
          <div key={gateway.id} className="gateway-card">
            
            {gateway.showCertFlashingPopup && (
              <div className="gateway-popup">
                <div className="popup-content">
                  <h3>{gateway.gatewayPopupMessage}</h3>
                  <button className="ok-btn" onClick={() => handleCertFlashingOk(gateway.id)}>OK</button>
                </div>
              </div>
            )}

            {gateway.showCEValidatePopup && (
              <div className="gateway-popup">
                <div className="popup-content">
                  <h3>{gateway.gatewayPopupMessage}</h3>
                  <button className="ok-btn" onClick={() => handleCEValidateOk(gateway.id)}>OK</button>
                </div>
              </div>
            )}

            {gateway.showApiResponsePopup && (
              <div className="gateway-popup">
                <div className="popup-content">
                  <p>{gateway.gatewayPopupMessage}</p>
                  {gateway.gatewayOkEnabled && (
                    <button className="ok-btn" onClick={() => handleGatewayPopupAction(gateway)}>OK</button>
                  )}
                </div>
              </div>
            )}

            {gateway.showRemoveEthernetPopup && (
              <div className="gateway-popup">
                <div className="popup-content">
                  <h3>{gateway.gatewayPopupMessage}</h3>
                  <div className="timer-text">{getTimerText(gateway)}</div>
                </div>
              </div>
            )}

            {gateway.showLedBlinkingPopup && (
              <div className="gateway-popup">
                <div className="popup-content">
                  <h3>{gateway.gatewayPopupMessage}</h3>
                  <div className="button-group">
                    <button className="yes-btn" onClick={() => handleLedBlinkingAnswer(gateway.id, true)}>Yes</button>
                    <button className="no-btn" onClick={() => handleLedBlinkingAnswer(gateway.id, false)}>No</button>
                  </div>
                </div>
              </div>
            )}

            {gateway.isWaitingForResponse && (
              <div className="response-wait-overlay">
                <div className="overlay-content">
                  <div className="spinner"></div>
                  <p>Waiting for response...</p>
                </div>
              </div>
            )}

            <div className="card-body">
              <h3 className="card-title">{gateway.gatewayName}</h3>

              {gateway.statusCode === undefined && (
                <div className="text-center my-3">
                  <div className="spinner"></div>
                  <p className="mt-2">{gateway.message || 'Testing...'}</p>
                </div>
              )}

              {gateway.statusCode === 200 && !gateway.finalReportSent && (
                <>
                  <p>Status: <span className="text-success">{gateway.message}</span></p>

                  {!gateway.ledCheckPassed && gateway.message !== 'LED Check Failed' && !gateway.showSendServerReport && (
                    <div className="led-check-section">
                      <h5 className="text-primary text-center mb-3">LED Check</h5>

                      <div className="led-column">
                        <button className="btn btn-sm btn-primary" onClick={() => testLed(gateway.id, 'red')}>
                          Test Red LEDs
                        </button>
                        <div className="led-grid">
                          {ledOptions.map((led, j) => (
                            <div key={j} className="led-item">
                              <label>{led}</label>
                              <span className="radio-group">
                                <label className="text-danger">
                                  <input type="radio" name={`redLed-${gateway.id}-${j}`}
                                    disabled={!gateway.redTested}
                                    onChange={() => setLedStatus(gateway.id, 'red', j, 1)}
                                    checked={gateway.redLedArray?.[j] === 1} /> Yes
                                </label>
                                <label>
                                  <input type="radio" name={`redLed-${gateway.id}-${j}`}
                                    disabled={!gateway.redTested}
                                    onChange={() => setLedStatus(gateway.id, 'red', j, 0)}
                                    checked={gateway.redLedArray?.[j] === 0} /> No
                                </label>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="led-column">
                        <button className="btn btn-sm btn-primary" onClick={() => testLed(gateway.id, 'green')}>
                          Test Green LEDs
                        </button>
                        <div className="led-grid">
                          {ledOptions.map((led, j) => (
                            <div key={j} className="led-item">
                              <label>{led}</label>
                              <span className="radio-group">
                                <label className="text-success">
                                  <input type="radio" name={`greenLed-${gateway.id}-${j}`}
                                    disabled={!gateway.greenTested}
                                    onChange={() => setLedStatus(gateway.id, 'green', j, 1)}
                                    checked={gateway.greenLedArray?.[j] === 1} /> Yes
                                </label>
                                <label>
                                  <input type="radio" name={`greenLed-${gateway.id}-${j}`}
                                    disabled={!gateway.greenTested}
                                    onChange={() => setLedStatus(gateway.id, 'green', j, 0)}
                                    checked={gateway.greenLedArray?.[j] === 0} /> No
                                </label>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <button className="btn btn-sm btn-primary validate-btn"
                        disabled={!(gateway.greenTested && gateway.redTested)}
                        onClick={() => validateLeds(gateway.id)}>
                        Validate LEDs
                      </button>
                    </div>
                  )}

                  {gateway.ledCheckPassed && !gateway.enableRtcCheck && !gateway.enableResetButtonCheck && !gateway.showSendServerReport && (
                    <div className="watchdog-section">
                      <h5 className="text-primary text-center mb-3">Watchdog check</h5>
                      <div className="button-group">

                        <div className="button-item">
                          <button className="btn btn-success" onClick={() => powerOn(gateway.id)}
                            disabled={gateway.powerOnInProgress}>
                            {!gateway.powerOnInProgress ? 'Power On' : `Powering On (${gateway.powerOnTime}s)`}
                          </button>

                          {gateway.powerOnCompleted && (
                            <div className="mt-2">
                              <span className="fw-bold d-block mb-2">Did the Hub reboot?</span>
                              <div className="radio-group">
                                <label>
                                  <input type="radio" name={`reboot-power-${gateway.id}`}
                                    onChange={() => setRebootStatus(gateway.id, 'powerOn', true)}
                                    checked={gateway.rebootStatusPowerOn === 'yes'} /> Yes
                                </label>
                                <label>
                                  <input type="radio" name={`reboot-power-${gateway.id}`}
                                    onChange={() => setRebootStatus(gateway.id, 'powerOn', false)}
                                    checked={gateway.rebootStatusPowerOn === 'no'} /> No
                                </label>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="button-item">
                          <button className="btn btn-success" onClick={() => reset(gateway.id)}
                            disabled={gateway.resetInProgress}>
                            {!gateway.resetInProgress ? 'Reset' : `Resetting (${gateway.resetOnTime}s)`}
                          </button>

                          {gateway.resetCompleted && (
                            <div className="mt-2">
                              <span className="fw-bold d-block mb-2">Did the Hub reboot?</span>
                              <div className="radio-group">
                                <label>
                                  <input type="radio" name={`reboot-reset-${gateway.id}`}
                                    onChange={() => setRebootStatus(gateway.id, 'reset', true)}
                                    checked={gateway.rebootStatusReset === 'yes'} /> Yes
                                </label>
                                <label>
                                  <input type="radio" name={`reboot-reset-${gateway.id}`}
                                    onChange={() => setRebootStatus(gateway.id, 'reset', false)}
                                    checked={gateway.rebootStatusReset === 'no'} /> No
                                </label>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {gateway.enableWatchdog && (
                        <div className="mt-3 text-center">
                          <button className="btn btn-warning" onClick={() => performWatchdogCheck(gateway.id)}>
                            Watchdog Check
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {gateway.enableRtcCheck && !gateway.enableResetButtonCheck && !gateway.showSendServerReport && (
                    <div className="rtc-section">
                      <h5 className="text-primary text-center mb-3">RTC Check</h5>
                      <div className="button-group">

                        <div className="button-item">
                          <button className="btn btn-success" onClick={() => rtcOnline(gateway.id)}
                            disabled={gateway.rtcOnlineInProgress || gateway.rtcOnlineCompleted}>
                            RTC ONLINE
                          </button>

                          {gateway.showRtcRemovePowerPopup && (
                            <div className="popup-backdrop">
                              <div className="popup-content">
                                <p>Please Remove the Power Adaptor and Click Next.</p>
                                <button className="btn btn-primary" onClick={() => startRtcRemovePowerCountdown(gateway.id)}>
                                  Next
                                </button>
                              </div>
                            </div>
                          )}

                          {gateway.showRtcConnectPowerPopup && (
                            <div className="popup-backdrop">
                              <div className="popup-content">
                                <p>Please connect the Power Adaptor and click Next.</p>
                                <button className="btn btn-primary" onClick={() => startRtcConnectPowerCountdown(gateway.id)}>
                                  Next
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="button-item">
                          <button className="btn btn-success" onClick={() => rtcOffline(gateway.id)}
                            disabled={gateway.rtcOnlineInProgress || !gateway.enableRtcOffline || gateway.rtcOfflineCompleted}>
                            RTC OFFLINE
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 text-center">
                        <button className="btn btn-warning" disabled={!gateway.rtcPassed}
                          onClick={() => performRtcCheck(gateway.id)}>
                          {gateway.rtcGuidedInProgress ? (
                            gateway.rtcFirstSecs > 0 ? `Wait (${gateway.rtcFirstSecs}s)` : `Wait (${gateway.rtcSecondSecs}s)`
                          ) : 'RTC Check'}
                        </button>
                      </div>
                    </div>
                  )}

                  {gateway.enableResetButtonCheck && !gateway.showSendServerReport && (
                    <div className="reset-section">
                      <h5 className="text-primary mb-3">Reset Button Check</h5>
                      
                      <button className="btn btn-info" onClick={() => showResetButtonPopup(gateway.id)}
                        disabled={gateway.goInProgress}>
                        {!gateway.goInProgress ? 'Go' : `Waiting (${gateway.remainingTime}s)`}
                      </button>

                      {gateway.showResetPopup && (
                        <div className="popup-backdrop">
                          <div className="popup-content">
                            <p>Please click the reset button and then click "Next".</p>
                            <button className="btn btn-primary" onClick={() => nextAfterReset(gateway.id)}>
                              Next
                            </button>
                          </div>
                        </div>
                      )}

                      {gateway.showGatewayRebootQuestion && (
                        <div className="mt-3">
                          <span className="fw-bold d-block mb-2">Did the Gateway reboot?</span>
                          <div className="radio-group">
                            <label>
                              <input type="radio" name={`gateway-reboot-${gateway.id}`}
                                onChange={() => updateGateway(gateway.id, { gatewayRebootStatus: 'yes' })} /> Yes
                            </label>
                            <label>
                              <input type="radio" name={`gateway-reboot-${gateway.id}`}
                                onChange={() => updateGateway(gateway.id, { gatewayRebootStatus: 'no' })} /> No
                            </label>
                          </div>
                          <button className="btn btn-primary mt-3"
                            disabled={!gateway.gatewayRebootStatus || gateway.gatewayRebootValidateInProgress}
                            onClick={() => validateGatewayReboot(gateway.id)}>
                            Validate
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {gateway.showSendServerReport && (
                    <div className="report-section">
                      <h5 className="text-success mb-3">Send Server Report</h5>

                      <div className="mb-3">
                        <label className="form-label fw-bold">Email:</label>
                        <input type="email" className="form-control" 
                          value={gateway.testerEmail}
                          onChange={(e) => updateGateway(gateway.id, { testerEmail: e.target.value })}
                          placeholder="Tester Email" required />
                      </div>

                      <button className="btn btn-primary" disabled={!gateway.testerEmail}
                        onClick={() => sendServerReport(gateway.id)}>
                        Send Report
                      </button>
                    </div>
                  )}

                  {gateway.showSimCheckSection && (
                    <div className="sim-section">
                      <h5 className="text-info mb-3">Hologram Sim Check</h5>

                      {!gateway.simInProgress && gateway.simPassed === null && (
                        <div className="mb-3">
                          <p className="mb-2">Insert SIM and repower, then click Next.</p>
                          <button className="btn btn-primary" disabled={gateway.simNextInProgress}
                            onClick={() => startSimCountdown(gateway.id)}>
                            {!gateway.simNextInProgress ? 'Next' : `Next (${gateway.simCountdownSeconds}s)`}
                          </button>
                        </div>
                      )}

                      {(gateway.simInProgress || gateway.isWaitingForResponse) && (
                        <div className="d-flex flex-column align-items-center">
                          <div className="spinner"></div>
                          <p className="mt-2">Initiating SIM test...</p>
                        </div>
                      )}

                      {!gateway.simInProgress && gateway.simPassed === true && (
                        <div className="text-success mt-2">
                          <strong>SIM OK:</strong> {gateway.simMessage}
                          {gateway.simIccid && <div>ICCID: {gateway.simIccid}</div>}
                        </div>
                      )}

                      {!gateway.simInProgress && gateway.simPassed === false && (
                        <div className="text-danger mt-2">
                          <strong>SIM Failed:</strong> {gateway.simMessage}
                        </div>
                      )}
                    </div>
                  )}

                  {gateway.showReportPopup && (
                    <div className="popup-backdrop">
                      <div className="popup-content">
                        <p>{gateway.reportMessage}</p>
                        <button className="btn btn-primary" onClick={() => updateGateway(gateway.id, { showReportPopup: false })}>
                          OK
                        </button>
                      </div>
                    </div>
                  )}

                </>
              )}
              {gateway.finalReportSent && (
                <div className="completion-message">
                  <h5>✅ Test Complete</h5>
                </div>
              )}

              
              {gateway.statusCode !== 200 && (
                <div className="error-section">
                  <p>Status: <span className="text-danger">{gateway.message}</span></p>
                  {gateway.failedTests?.length > 0 && (
                    <>
                      <h6 className="text-danger">Failed Tests:</h6>
                      <ul className="text-danger">
                        {gateway.failedTests.map((test, idx) => <li key={idx}>{test}</li>)}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

};

export default GatewayStatus;