import React, { useState } from 'react';
import GatewayStatus from './components/GatewayStatus';
import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';

function App() {
  const [gateways, setGateways] = useState([]);
  const [showTest, setShowTest] = useState(false);
  const [numGateways, setNumGateways] = useState(1);
  const [gatewayInputs, setGatewayInputs] = useState([{ ip: '', rsn: '' }]);

  const handleNumGatewaysChange = (e) => {
    const count = parseInt(e.target.value) || 1;
    setNumGateways(count);
    
    const newInputs = [];
    for (let i = 0; i < count; i++) {
      newInputs.push({ ip: '', rsn: '' });
    }
    setGatewayInputs(newInputs);
  };

  const handleInputChange = (index, field, value) => {
    const updated = [...gatewayInputs];
    updated[index][field] = value;
    setGatewayInputs(updated);
  };

  const startTesting = () => {
    const validGateways = gatewayInputs.filter(g => g.ip.trim() !== '' && g.rsn.trim() !== '');
    if (validGateways.length === 0) {
      alert('Please enter at least one gateway IP and RSN');
      return;
    }
    setGateways(validGateways);
    setShowTest(true);
  };

  const resetTesting = () => {
    setShowTest(false);
    setGateways([]);
  };

  return (
    <div className="App">
      {!showTest ? (
        <div className="container mt-5">
          <h2 className="text-center mb-4">Gateway Testing Dashboard</h2>
          
          <div className="card p-4">
            <div className="mb-3">
              <label className="form-label fw-bold">Number of Gateways:</label>
              <select 
                className="form-select w-auto" 
                value={numGateways} 
                onChange={handleNumGatewaysChange}
              >
                {[1,2,3,4,5,6,7,8,9,10].map(n => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div className="gateway-inputs">
              {gatewayInputs.map((gateway, index) => (
                <div key={index} className="row mb-3">
                  <div className="col-md-5">
                    <input
                      type="text"
                      className="form-control"
                      placeholder={`Gateway ${index + 1} IP`}
                      value={gateway.ip}
                      onChange={(e) => handleInputChange(index, 'ip', e.target.value)}
                    />
                  </div>
                  <div className="col-md-5">
                    <input
                      type="text"
                      className="form-control"
                      placeholder={`Gateway ${index + 1} RSN`}
                      value={gateway.rsn}
                      onChange={(e) => handleInputChange(index, 'rsn', e.target.value)}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="text-center mt-4">
              <button className="btn btn-primary btn-lg" onClick={startTesting}>
                Start Testing
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <button className="btn btn-secondary m-3" onClick={resetTesting}>
            ← Back to Dashboard
          </button>
          <GatewayStatus initialGateways={gateways} />
        </>
      )}
    </div>
  );
}

export default App;