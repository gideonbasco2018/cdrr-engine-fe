export const WORKFLOW = {
  "Quality Evaluation": {
    "Endorsed to Checker": "Checking",
    "For Compliance": "Compliance",
    "Endorsed to Supervisor": "Supervisor",
    "Draft Recommendation": "Checking",
    "Returned to S&E Evaluator": "S&E",
    "Endorsed to S&E (Parallel)": "S&E", 
    "Endorsed to S&E": "S&E",
  },
  "S&E": {
    "Endorsed to S&E Supervisor": "S&E Supervisor",
    "Endorsed to S&E Checker": "S&E Checker",
    "Endorsed to S&E Supervisor and Statistician (Parallel)": "S&E Supervisor",
    "Approved": "Quality Evaluation",
    "Rejected": "Quality Evaluation",
  },
  "S&E Supervisor": {
    "Checked and Returned to S&E Evaluator": "S&E",
    "Signed and Returned to S&E Evaluator": "S&E",
    "Endorsed to S&E Evaluator and Statistician (Parallel)": "S&E",
  },
  "S&E Checker": {                                   
    "Checked and Returned to S&E Evaluator": "S&E",
    "Signed and Returned to S&E Evaluator": "S&E",
  },
  "S&E Statistician": {
    "Return to S&E Evaluator": "S&E",
    "Endorsed to S&E Supervisor": "S&E Supervisor",
  },
  Compliance: {
    "For Compliance": "Compliance",
    "Endorsed to Checker": "Checking",
    "Endorsed to Supervisor": "Supervisor",
    "Endorsed to S&E (Parallel)": "S&E",
  },
  Checking: {
    "Checked and returned to evaluator": "Quality Evaluation",
    "Forwarded to Supervisor": "Supervisor",
  },
  Supervisor: {
    "Endorsed to QA Admin": "QA Admin",
    "Returned to Evaluator": "Quality Evaluation",
  },
  "QA Admin": {
    "Endorsed to LRD Chief Admin": "LRD Chief Admin",
    "Returned to Evaluator": "Quality Evaluation",
  },
  "LRD Chief Admin": {
    "Endorsed to OD-Receiving": "OD-Receiving",
  },
  "OD-Receiving": {
    "Endorsed to CDRR Director for signature": "CDRR-OD Signature Facilitator",
  },
  "CDRR-OD Signature Facilitator": {
    "Endorsed to OD-Releasing": "OD-Releasing",
    "Returned to LRD": "LRD Chief Admin",
  },
   "OD-Releasing": {
    "Scanned and Endorsed to Releasing Officer": "Releasing Officer",
  },
  "Releasing Officer": { default: null },
  "LRD Decking": {
    "For Decking": "Quality Evaluation", 
  },
  "OD Review": {
    "Approved OD": "OD-Releasing",
    "Disapproved OD": "OD-Releasing",
  },
  "PRSDD Quality Evaluation": {
    "Endorsed to Checker": "PRSDD Checking",
    "For Compliance": "PRSDD Compliance",
  },
  "PRSDD Compliance": {
    "For Compliance": "PRSDD Compliance",
    "Endorsed to Checker": "PRSDD Checking",
  },
  "PRSDD Checking": {
    "Endorsed to PRSDD Chief Admin": "PRSDD Chief Admin",    
    "Returned to Quality Evaluation": "PRSDD Quality Evaluation",
  },
  "PRSDD Supervisor": {
    "Endorsed to QA Admin": "PRSDD QA Admin",
    "Returned to Evaluator": "PRSDD Quality Evaluation",
  },
  "PRSDD QA Admin": {
    "Endorsed to PRSDD Chief Admin": "PRSDD Chief Admin",
    "Returned to Evaluator": "PRSDD Quality Evaluation",
  },
  "PRSDD Chief Admin": {
    "Endorsed to OD-Receiving": "OD-Receiving",
  },
    
};

export const STEP_GROUP_MAP = {
  "LRD Decking": 2,
  "Quality Evaluation": 3,
  "S&E": 13,  
  Compliance: 4,
  Checking: 4,
  Supervisor: 5,
  "QA Admin": 16,
  "LRD Chief Admin": 17,
  "OD-Receiving": 18,
  "OD-Releasing": 19,
  "Releasing Officer": 8,
  Record: 15,
  "S&E Supervisor": 20,
  "S&E Checker": 21,
  "S&E Statistician": 41,
  "OD Review": 22,
  "PRSDD PMS SEC & MSU": 23,
  "PRSDD Checking": 25,
  "PRSDD Supervisor": 26,
  "PRSDD QA Admin": 27,
  "PRSDD Chief Admin":28,
  "PRSDD Compliance": 4,
  "CDRR-OD Signature Facilitator": 40,
};

export const STEP_DECISIONS = {
  "Quality Evaluation": [
    "Endorsed to Checker",
    "Endorsed to Supervisor",
    "For Compliance",
    "Draft Recommendation",
    "Returned to S&E Evaluator",
    "Endorsed to S&E (Parallel)", 
    "Endorsed to S&E",
  ],
  "S&E": [
    "Endorsed to S&E Supervisor",
    "Endorsed to S&E Checker",
    "Endorsed to S&E Supervisor and Statistician (Parallel)",
    "Approved",
    "Rejected",
  ],
  "S&E Supervisor": [
    "Checked and Returned to S&E Evaluator",
    "Signed and Returned to S&E Evaluator",
    "Endorsed to S&E Evaluator and Statistician (Parallel)",
  ],
  "S&E Checker": [                                 
    "Checked and Returned to S&E Evaluator",
    "Signed and Returned to S&E Evaluator",
  ],
  "S&E Statistician": [
    "Return to S&E Evaluator",
    "Endorsed to S&E Supervisor",
  ],
  Compliance: [
    "Endorsed to Checker",
    "For Compliance",
    "Endorsed to Supervisor",
    "Endorsed to S&E (Parallel)",
  ],
  Checking: ["Checked and returned to evaluator", "Forwarded to Supervisor", ],
  Supervisor: ["Endorsed to QA Admin", "Returned to Evaluator"],
  "QA Admin": [
    "Endorsed to LRD Chief Admin",
    "Returned to Evaluator",
  ],
  "LRD Chief Admin": ["Endorsed to OD-Receiving"],
  "OD-Receiving": ["Endorsed to CDRR Director for signature"],
  "CDRR-OD Signature Facilitator": ["Endorsed to OD-Releasing", "Returned to LRD"],
  "OD-Releasing": ["Scanned and Endorsed to Releasing Officer"],
  "Releasing Officer": ["Released"],
  "LRD Decking": ["For Decking"], 
  "OD Review": [
    "Approved OD",
    "Disapproved OD",
  ],
  "PRSDD Quality Evaluation": [
    "Endorsed to Checker",
    "For Compliance",
  ],
  "PRSDD Checking": [
    "Endorsed to PRSDD Chief Admin", 
    "Returned to Quality Evaluation",
  ],
  "PRSDD QA Admin": [
    "Endorsed to PRSDD Chief Admin",
    "Returned to Evaluator",
  ],
  "PRSDD Chief Admin": [
    "Endorsed to OD-Receiving",
  ],
  "PRSDD Compliance": [
    "Endorsed to Checker",
    "For Compliance",
  ],
};

export const DECISION_DOCTRACK = {
  "Endorsed to Checker": "Forwarded to Senior Evaluator for checking",
  "Endorsed to Supervisor": "Forwarded to Supervisor for review and signing of the final recommendation",
  "For Compliance": "Endorsed for compliance",
  "Checked and returned to evaluator": "Return to evaluator for the result of recommendation",
  "Endorsed to QA Admin": "Forwarded to LRD Chief for signing",
  "Endorsed to LRD Chief Admin": "Checked and Forwarded to LRD Admin",
  "Returned to Evaluator": "Return to Evaluator for Clarification",
  "Endorsed to OD-Receiving": "Signed by LRD Chief and forwarded to CDRR Director for signing",
  "Endorsed to CDRR Director for signature": "Received by CDRR-OD",
  "Endorsed to OD-Releasing": "Signed by CDRR Director, forwarded to OD-Releasing",
  "Returned to LRD": "Returned to LRD",
  "Scanned and Endorsed to Releasing Officer": "", // dynamic — date injected at runtime
  "Released": "Scanned and stamp, Forwarded to ICTMD Records",
  "Draft Recommendation": "Forwarded draft recommendation to checker for cross-evaluation",  
  "Returned to S&E Evaluator": "Returned to S&E Evaluator for clarification",
  "Endorsed to S&E Supervisor": "Forwarded to S&E Supervisor for review",
  "Endorsed to S&E Checker": "Forwarded to S&E Checker for review",
  "Checked and Returned to S&E Evaluator": "Checked by S&E Supervisor and returned to S&E Evaluator for processing",
  "Signed and Returned to S&E Evaluator": "Reviewed and signed by S&E Supervisor. Returned to S&E Evaluator for further processing.",
  "Approved": "Approved by S&E",
  "Rejected": "Rejected by S&E",
  "Forwarded to Supervisor": "Forwarded to Supervisor for review and signing of the final recommendation",
  "For Cancellation": "Application cancelled",
  "For Decking": "Forwarded to Evaluator",
  "Approved OD": "Approved by CDRR Director",
  "Disapproved OD": "Disapproved by CDRR Director",
  "Endorsed to S&E (Parallel)": "Forwarded to S&E for parallel evaluation; Quality Evaluation continues processing simultaneously",
  "Endorsed to S&E": "Forwarded to S&E for evaluation",
  "Endorsed to S&E Supervisor and Statistician (Parallel)": "Forwarded to S&E Supervisor and S&E Statistician for parallel review",
  "Endorsed to S&E Evaluator and Statistician (Parallel)": "Reviewed by S&E Supervisor. Forwarded to S&E Evaluator and S&E Statistician for parallel processing",
};

export const EDITABLE_STEPS = [
  "Quality Evaluation",
  "Checking",
  "Supervisor",
  "LRD Chief Admin",
  "Releasing Officer",
  "QA Admin",
  "S&E",             
  "S&E Supervisor",
  "S&E Checker",
  "S&E Statistician",
  "OD Review",
];

export const DEFAULT_WORKING_DAYS = 20;

export const getNextStep = (currentStep, decision) => {
  const config = WORKFLOW[currentStep];
  if (!config) return null;
  return config[decision] ?? config.default ?? null;
};

export const STEP_DECISION_DOCTRACK = {
  "S&E Checker": {
    "Checked and Returned to S&E Evaluator":
      "Checked by S&E Checker and returned to S&E Evaluator for processing",
    "Signed and Returned to S&E Evaluator":
      "Reviewed and signed by S&E Checker. Returned to S&E Evaluator for further processing.",
  },
  "S&E Statistician": {
    "Return to S&E Evaluator":
      "Reviewed and Checked by S&E Statistician. Returned to S&E Evaluator for processing",
    "Endorsed to S&E Supervisor":
      "Reviewed and Checked by S&E Statistician. Forwarded to S&E Supervisor for review",
  },
  "PRSDD Quality Evaluation": {
    "Endorsed to Checker": "Forwarded to Senior Evaluator for checking",
  },
  "PRSDD Checking": {
    "Endorsed to PRSDD Chief Admin": "Checked and Forwarded to PRSDD Admin", 
    "Returned to Quality Evaluation": "Returned to evaluator for correction/clarification",
  },
  "PRSDD Supervisor": {
    "Endorsed to QA Admin": "Forwarded to LRD Chief for signing",
    "Returned to Evaluator": "Returned to evaluator for correction/clarification",
  },
  "PRSDD QA Admin": {
    "Endorsed to PRSDD Chief Admin": "Checked and Forwarded to PRSDD Admin",
    "Returned to Evaluator": "Returned to evaluator for correction/clarification",
  },
  Compliance: {
    "Endorsed to S&E (Parallel)":
      "Forwarded to S&E for parallel evaluation; Compliance continues processing simultaneously",
  },

};