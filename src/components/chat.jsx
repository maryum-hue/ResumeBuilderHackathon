import React, { useState, useEffect , useRef,ref} from "react";
import './chat.css';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Loader2, Moon, Sun, ChevronDown, ChevronUp } from "lucide-react";

import { 
  User, Mail, Phone, MapPin, Briefcase, 
  GraduationCap, Award, Globe, Plus, Trash2,
  Download, Eye, Edit, Save, LogOut, LogIn,
  Upload, Database, FileText,
  Shield, CheckCircle, XCircle
} from "lucide-react";

// FIREBASE IMPORTS - FIREBASE 9 MODULAR SDK
import { initializeApp } from "firebase/app";
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  getAuth
} from "firebase/auth";

import { 
  collection,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  onSnapshot,
  query
  ,
  orderBy
} from "firebase/firestore"; // Firestore functions

import { 
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  getStorage
} from "firebase/storage";

// Import your firebase config (update this path as needed)
import { auth, database as db, storage } from "../config/firebase";


const googleProvider = new GoogleAuthProvider();

export default function ResumeBuilderDemo() {
  // ... rest of your component
  // ... rest of your component code
  // User state
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [pdfError, setPdfError] = useState("");

  // Auth forms
  const [showAuthForm, setShowAuthForm] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [authData, setAuthData] = useState({
    email: "",
    password: "",
    confirmPassword: ""
  });

  // Resume data
  const [data, setData] = useState({
    personalInfo: {
      name: "",
      title: "",
      email: "",
      phone: "",
      location: "",
      website: "",
      summary: "",
      photoUrl: ""
    },
    experience: [
      { id: Date.now(), company: "", position: "", duration: "", description: "" }
    ],
    education: [
      { id: Date.now() + 1, institution: "", degree: "", year: "" }
    ],
    skills: [],
    currentSkill: "",
    template: "classic",
    lastUpdated: null,
    createdAt: null
  });

  const [theme, setTheme] = useState("light");
  const [previewMode, setPreviewMode] = useState(false);
  const [activeSection, setActiveSection] = useState("personal");
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState("default");
  const [showResumesPanel, setShowResumesPanel] = useState(true);
  const [showResumeNameModal, setShowResumeNameModal] = useState(false);
  const [resumeNameInput, setResumeNameInput] = useState("");

  // Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      if (currentUser) {
        loadUserResumes(currentUser.uid);
        if (selectedResumeId === "default") {
          loadResumeData(currentUser.uid, "default");
        }
      }
    });
    return () => unsubscribe();
  }, []);

// Load user's resumes list
const loadUserResumes = async (userId) => {
  try {
    const resumesRef = collection(db, `users/${userId}/resumes`);
    const q = query(resumesRef, orderBy("lastUpdated", "desc"));
    
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const resumesList = [];
      querySnapshot.forEach((doc) => {
        const resumeData = doc.data();
        resumesList.push({
          id: doc.id,
          ...resumeData
        });
      });
      setResumes(resumesList);
    });

    // Store unsubscribe function for cleanup
    return unsubscribe;
  } catch (error) {
    console.error("Error loading resumes:", error);
    setAuthError("Failed to load resumes");
    setTimeout(() => setAuthError(""), 3000);
  }
};

// Load specific resume data
const loadResumeData = async (userId, resumeId) => {
  try {
    if (resumeId === "default") {
      // Create a new empty resume for default
      setData({
        personalInfo: {
          name: "",
          title: "",
          email: user?.email || "",
          phone: "",
          location: "",
          website: "",
          summary: "",
          photoUrl: ""
        },
        experience: [
          { id: Date.now(), company: "", position: "", duration: "", description: "" }
        ],
        education: [
          { id: Date.now() + 1, institution: "", degree: "", year: "" }
        ],
        skills: [],
        currentSkill: "",
        template: "classic",
        lastUpdated: null,
        createdAt: null
      });
      return;
    }

    const resumeRef = doc(db, `users/${userId}/resumes/${resumeId}`);
    const docSnap = await getDoc(resumeRef);
    
    if (docSnap.exists()) {
      const resumeData = docSnap.data();
      setData(resumeData);
      setSelectedResumeId(resumeId);
      setAuthSuccess("Resume loaded successfully!");
      setTimeout(() => setAuthSuccess(""), 3000);
    }
  } catch (error) {
    console.error("Error loading resume:", error);
    setAuthError("Failed to load resume");
    setTimeout(() => setAuthError(""), 3000);
  }
};

// Save resume to Firestore
const saveResume = async (resumeName = "My Resume") => {
  if (!user) {
    setAuthError("Please sign in to save your resume");
    return;
  }

  setSaving(true);
  try {
    const resumeId = selectedResumeId === "default" ? `resume_${Date.now()}` : selectedResumeId;
    const resumeRef = doc(db, `users/${user.uid}/resumes/${resumeId}`);
    
    const resumeData = {
      ...data,
      name: resumeName,
      lastUpdated: Date.now(),
      createdAt: data.createdAt || Date.now(),
      userId: user.uid
    };
    
    await setDoc(resumeRef, resumeData, { merge: true });

    setSelectedResumeId(resumeId);
    setAuthSuccess("Resume saved successfully to Firestore!");
    setTimeout(() => setAuthSuccess(""), 3000);
  } catch (error) {
    console.error("Error saving resume:", error);
    setAuthError("Failed to save resume: " + error.message);
  } finally {
    setSaving(false);
  }
};

// Delete resume from Firestore
const deleteResume = async (resumeId) => {
  if (!user || !window.confirm("Are you sure you want to delete this resume? This action cannot be undone.")) return;

  try {
    const resumeRef = doc(db, `users/${user.uid}/resumes/${resumeId}`);
    await deleteDoc(resumeRef);
    
    if (selectedResumeId === resumeId) {
      createNewResume();
    }
    setAuthSuccess("Resume deleted successfully!");
    setTimeout(() => setAuthSuccess(""), 3000);
  } catch (error) {
    console.error("Error deleting resume:", error);
    setAuthError("Failed to delete resume: " + error.message);
  }
};

// Simple save function (use this for your button)
const handleSaveResume = async () => {
  if (!user) {
    setAuthError("Please sign in to save your resume");
    setTimeout(() => setAuthError(""), 3000);
    return;
  }

  if (!data.personalInfo.name.trim()) {
    setAuthError("Please enter your name before saving");
    setTimeout(() => setAuthError(""), 3000);
    return;
  }

  setSaving(true);
  try {
    const resumeId = selectedResumeId === "default" ? `resume_${Date.now()}` : selectedResumeId;
    const resumeName = data.personalInfo.name.trim() ? 
      `${data.personalInfo.name} Resume` : "My Resume";
    
    const resumeRef = doc(db, `users/${user.uid}/resumes/${resumeId}`);
    
    const resumeData = {
      ...data,
      name: resumeName,
      lastUpdated: Date.now(),
      createdAt: data.createdAt || Date.now(),
      userId: user.uid
    };
    
    await setDoc(resumeRef, resumeData, { merge: true });

    setSelectedResumeId(resumeId);
    setAuthSuccess(`"${resumeName}" saved to Firestore!`);
    setTimeout(() => setAuthSuccess(""), 3000);
  } catch (error) {
    console.error("Save error:", error);
    setAuthError("Save failed: " + error.message);
    setTimeout(() => setAuthError(""), 3000);
  } finally {
    setSaving(false);
  }
};
  // Prompt for resume name and save
const promptAndSaveResume = async () => {
  if (!user) {
    setAuthError("Please sign in to save your resume");
    setTimeout(() => setAuthError(""), 3000);
    return;
  }

  if (!data.personalInfo.name.trim()) {
    setAuthError("Please enter at least your name before saving");
    setTimeout(() => setAuthError(""), 3000);
    return;
  }

  setSaving(true);
  try {
    const resumeId = selectedResumeId === "default" ? `resume_${Date.now()}` : selectedResumeId;
    const resumeName = data.personalInfo.name.trim() ? 
      `${data.personalInfo.name} Resume` : "My Resume";
    
    // FIXED: Use doc() instead of ref()
    const resumeRef = doc(db, `users/${user.uid}/resumes/${resumeId}`);
    const resumeData = {
      ...data,
      name: resumeName,
      lastUpdated: Date.now(),
      createdAt: data.createdAt || Date.now(),
      userId: user.uid
    };
    
    // FIXED: Use setDoc() instead of set()
    await setDoc(resumeRef, resumeData);
    setSelectedResumeId(resumeId);
    setAuthSuccess(`Resume "${resumeName}" saved to cloud!`);
    setTimeout(() => setAuthError(""), 3000);
  } catch (error) {
    console.error("Save error:", error);
    setAuthError("Save failed: " + error.message);
    setTimeout(() => setAuthError(""), 3000);
  } finally {
    setSaving(false);
  }
};


const createNewResumeWithName = async () => {
  if (!resumeNameInput.trim()) {
    setAuthError("Please enter a resume name");
    return;
  }

  if (!user) {
    setAuthError("Please sign in to create a resume");
    return;
  }

  try {
    const newResumeId = `resume_${Date.now()}`;
    const newResumeData = {
      personalInfo: {
        name: "",
        title: "",
        email: user.email || "",
        phone: "",
        location: "",
        website: "",
        summary: "",
        photoUrl: ""
      },
      experience: [
        { id: Date.now(), company: "", position: "", duration: "", description: "" }
      ],
      education: [
        { id: Date.now() + 1, institution: "", degree: "", year: "" }
      ],
      skills: [],
      currentSkill: "",
      template: "classic",
      lastUpdated: Date.now(),
      createdAt: Date.now(),
      name: resumeNameInput,
      userId: user.uid
    };

    // FIXED: Use doc() and setDoc()
    const resumeRef = doc(db, `users/${user.uid}/resumes/${newResumeId}`);
    await setDoc(resumeRef, newResumeData);

    // Update local state
    setData(newResumeData);
    setSelectedResumeId(newResumeId);
    setShowResumeNameModal(false);
    setResumeNameInput("");
    setAuthSuccess("New resume created and saved!");
    setTimeout(() => setAuthSuccess(""), 3000);
  } catch (error) {
    console.error("Error creating resume:", error);
    setAuthError("Failed to create resume");
    setTimeout(() => setAuthError(""), 3000);
  }
};
  // Create new empty resume (without name prompt)
  const createNewResume = () => {
    const newResumeData = {
      personalInfo: {
        name: "",
        title: "",
        email: user?.email || "",
        phone: "",
        location: "",
        website: "",
        summary: "",
        photoUrl: ""
      },
      experience: [
        { id: Date.now(), company: "", position: "", duration: "", description: "" }
      ],
      education: [
        { id: Date.now() + 1, institution: "", degree: "", year: "" }
      ],
      skills: [],
      currentSkill: "",
      template: "classic",
      lastUpdated: null,
      createdAt: null
    };

    setData(newResumeData);
    setSelectedResumeId("default");
    setAuthSuccess("New resume created. Fill it out and save to cloud!");
    setTimeout(() => setAuthSuccess(""), 3000);
  };

  // Delete resume
  // const deleteResume = async (resumeId) => {
  //   if (!user || !window.confirm("Are you sure you want to delete this resume? This action cannot be undone.")) return;

  //   try {
  //     const resumeRef = ref(database, `users/${user.uid}/resumes/${resumeId}`);
  //     await remove(resumeRef);
      
  //     if (selectedResumeId === resumeId) {
  //       createNewResume();
  //     }
  //     setAuthSuccess("Resume deleted successfully!");
  //     setTimeout(() => setAuthSuccess(""), 3000);
  //   } catch (error) {
  //     console.error("Error deleting resume:", error);
  //     setAuthError("Failed to delete resume");
  //   }
  // };

  // Upload profile photo
  const uploadProfilePhoto = async (file) => {
    if (!user) {
      setAuthError("Please sign in to upload photos");
      return;
    }

    setUploadingPhoto(true);
    try {
      const fileRef = storageRef(storage, `profile_photos/${user.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(fileRef, file);
      const downloadURL = await getDownloadURL(fileRef);
      
      setData(prev => ({
        ...prev,
        personalInfo: {
          ...prev.personalInfo,
          photoUrl: downloadURL
        }
      }));
      
      setAuthSuccess("Profile photo uploaded successfully!");
      setTimeout(() => setAuthSuccess(""), 3000);
    } catch (error) {
      console.error("Error uploading photo:", error);
      setAuthError("Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Auth handlers
  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthSuccess("");

    try {
      if (isLogin) {
        // Login
        await signInWithEmailAndPassword(auth, authData.email, authData.password);
        setAuthSuccess("Logged in successfully!");
      } else {
        // Sign up
        if (authData.password !== authData.confirmPassword) {
          setAuthError("Passwords don't match");
          return;
        }
        await createUserWithEmailAndPassword(auth, authData.email, authData.password);
        setAuthSuccess("Account created successfully!");
      }
      setShowAuthForm(false);
      setAuthData({ email: "", password: "", confirmPassword: "" });
    } catch (error) {
      setAuthError(error.message);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthSuccess("Logged in with Google!");
      setShowAuthForm(false);
    } catch (error) {
      setAuthError(error.message);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setAuthSuccess("Logged out successfully!");
      setData({
        personalInfo: {
          name: "",
          title: "",
          email: "",
          phone: "",
          location: "",
          website: "",
          summary: "",
          photoUrl: ""
        },
        experience: [
          { id: Date.now(), company: "", position: "", duration: "", description: "" }
        ],
        education: [
          { id: Date.now() + 1, institution: "", degree: "", year: "" }
        ],
        skills: [],
        currentSkill: "",
        template: "classic",
        lastUpdated: null,
        createdAt: null
      });
      setSelectedResumeId("default");
      setResumes([]);
    } catch (error) {
      setAuthError(error.message);
    }
  };

  // Resume data handlers
  const handlePersonalChange = (field, value) => {
    setData(prev => ({
      ...prev,
      personalInfo: { ...prev.personalInfo, [field]: value }
    }));
  };

  const addExperience = () => {
    const newId = Date.now();
    setData(prev => ({
      ...prev,
      experience: [
        ...prev.experience,
        { id: newId, company: "", position: "", duration: "", description: "" }
      ]
    }));
  };

  const removeExperience = (id) => {
    if (data.experience.length > 1) {
      setData(prev => ({
        ...prev,
        experience: prev.experience.filter(exp => exp.id !== id)
      }));
    }
  };

  const updateExperience = (id, field, value) => {
    setData(prev => ({
      ...prev,
      experience: prev.experience.map(exp =>
        exp.id === id ? { ...exp, [field]: value } : exp
      )
    }));
  };

  const addEducation = () => {
    const newId = Date.now();
    setData(prev => ({
      ...prev,
      education: [
        ...prev.education,
        { id: newId, institution: "", degree: "", year: "" }
      ]
    }));
  };

  const updateEducation = (id, field, value) => {
    setData(prev => ({
      ...prev,
      education: prev.education.map(edu =>
        edu.id === id ? { ...edu, [field]: value } : edu
      )
    }));
  };

  const addSkill = () => {
    if (data.currentSkill.trim()) {
      setData(prev => ({
        ...prev,
        skills: [...prev.skills, data.currentSkill.trim()],
        currentSkill: ""
      }));
    }
  };

  const removeSkill = (index) => {
    setData(prev => ({
      ...prev,
      skills: prev.skills.filter((_, i) => i !== index)
    }));
  };

  const downloadResume = () => {
    const element = document.createElement("a");
    const file = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
    element.href = URL.createObjectURL(file);
    element.download = `resume_${data.personalInfo.name || 'my_resume'}.json`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

// const handleSaveResume = async () => {
//   if (!user) {
//     setAuthError("Please sign in to save your resume");
//     setTimeout(() => setAuthError(""), 3000);
//     return;
//   }

//   setSaving(true);
//   setAuthError("");
//   setAuthSuccess("");

//   try {
//     // Generate resume ID and name
//     const resumeId = selectedResumeId === "default" ? `resume_${Date.now()}` : selectedResumeId;
//     const resumeName = data.personalInfo.name?.trim() 
//       ? `${data.personalInfo.name} Resume` 
//       : `My Resume ${new Date().toLocaleDateString()}`;

//     // Prepare resume data
//     const resumeData = {
//       ...data,
//       name: resumeName,
//       lastUpdated: Date.now(),
//       createdAt: data.createdAt || Date.now(),
//       userId: user.uid
//     };

//     // Save to Firebase
//     const resumeRef = ref(database, `users/${user.uid}/resumes/${resumeId}`);
//     await set(resumeRef, resumeData);

//     // Update state
//     setSelectedResumeId(resumeId);
//     setAuthSuccess(`✅ Resume saved successfully!`);
    
//     // Reload resumes list
//     loadUserResumes(user.uid);
    
//     setTimeout(() => setAuthSuccess(""), 3000);
//   } catch (error) {
//     console.error("🔥 Firebase save error:", error);
//     setAuthError(`❌ Save failed: ${error.message}`);
//     setTimeout(() => setAuthError(""), 5000);
//   } finally {
//     setSaving(false);
//   }
// };

  const exportAsPDF = async () => {
    setGeneratingPDF(true);
    setPdfError("");
    
    try {
      const resumePreview = document.querySelector('.resume-preview');
      
      if (!resumePreview) {
        throw new Error('Resume preview not found');
      }

      const pdfContainer = document.createElement('div');
      pdfContainer.style.position = 'absolute';
      pdfContainer.style.left = '-9999px';
      pdfContainer.style.width = '210mm';
      pdfContainer.style.backgroundColor = 'white';
      pdfContainer.style.padding = '20mm';
      pdfContainer.style.fontFamily = 'Arial, sans-serif';
      
      const content = resumePreview.cloneNode(true);
      content.style.width = '100%';
      content.style.backgroundColor = 'white';
      content.style.color = '#000000';
      
      const buttons = content.querySelectorAll('button');
      buttons.forEach(btn => btn.remove());
      
      const cloudStatus = content.querySelector('.cloud-status');
      if (cloudStatus) cloudStatus.remove();
      
      pdfContainer.appendChild(content);
      document.body.appendChild(pdfContainer);
      
      const options = {
        scale: 3,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      };
      
      const canvas = await html2canvas(pdfContainer, options);
      const imgWidth = 210;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgData = canvas.toDataURL('image/png');
      
      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
      
      const fileName = `Resume_${data.personalInfo.name || 'MyResume'}_${new Date().toISOString().split('T')[0]}.pdf`;
      pdf.save(fileName);
      
      document.body.removeChild(pdfContainer);
      
      setAuthSuccess('PDF generated successfully!');
      setTimeout(() => setAuthSuccess(""), 3000);
      
    } catch (error) {
      console.error('PDF generation error:', error);
      setPdfError(`Failed to generate PDF: ${error.message}`);
      setAuthError('Failed to generate PDF. Please try again.');
      setTimeout(() => {
        setPdfError('');
        setAuthError('');
      }, 5000);
    } finally {
      setGeneratingPDF(false);
    }
  };

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p className="loading-text">Loading...</p>
      </div>
    );
  }

  return (
    <div className={`app-container ${theme}-theme`}>
      {/* Resume Name Modal */}
      {showResumeNameModal && (
        <div className="auth-modal-overlay">
          <div className={`auth-modal ${theme}-theme`}>
            <h2 className="auth-title">Name Your Resume</h2>
            
            {authError && (
              <div className="alert-error">
                <XCircle size={20} />
                {authError}
              </div>
            )}
            
            <form onSubmit={(e) => {
              e.preventDefault();
              createNewResumeWithName();
            }} className="auth-form">
              <input
                type="text"
                placeholder="Enter resume name (e.g., 'Software Engineer Resume')"
                className="auth-input"
                value={resumeNameInput}
                onChange={(e) => setResumeNameInput(e.target.value)}
                required
                autoFocus
              />
              
              <div className="modal-actions">
                <button
                  type="submit"
                  className="auth-submit-btn"
                >
                  Create Resume
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowResumeNameModal(false);
                    setResumeNameInput("");
                  }}
                  className="auth-cancel-btn"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Auth Modal */}
      {showAuthForm && (
        <div className="auth-modal-overlay">
          <div className={`auth-modal ${theme}-theme`}>
            <h2 className="auth-title">
              {isLogin ? "Sign In" : "Create Account"}
            </h2>
            
            {authError && (
              <div className="alert-error">
                <XCircle size={20} />
                {authError}
              </div>
            )}
            
            {authSuccess && (
              <div className="alert-success">
                <CheckCircle size={20} />
                {authSuccess}
              </div>
            )}

            <form onSubmit={handleAuth} className="auth-form">
              <input
                type="email"
                placeholder="Email"
                className="auth-input"
                value={authData.email}
                onChange={(e) => setAuthData(prev => ({ ...prev, email: e.target.value }))}
                required
              />
              
              <input
                type="password"
                placeholder="Password"
                className="auth-input"
                value={authData.password}
                onChange={(e) => setAuthData(prev => ({ ...prev, password: e.target.value }))}
                required
              />
              
              {!isLogin && (
                <input
                  type="password"
                  placeholder="Confirm Password"
                  className="auth-input"
                  value={authData.confirmPassword}
                  onChange={(e) => setAuthData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                  required
                />
              )}
              
              <button
                type="submit"
                className="auth-submit-btn"
              >
                {isLogin ? "Sign In" : "Create Account"}
              </button>
            </form>
            
            <div className="google-auth-container">
              <button
                onClick={handleGoogleSignIn}
                className="google-auth-btn"
              >
                <img src="https://www.google.com/favicon.ico" alt="Google" className="google-icon" />
                Continue with Google
              </button>
            </div>
            
            <p className="auth-switch-text">
              {isLogin ? "Don't have an account? " : "Already have an account? "}
              <button
                onClick={() => setIsLogin(!isLogin)}
                className="auth-switch-btn"
              >
                {isLogin ? "Sign Up" : "Sign In"}
              </button>
            </p>
            
            <button
              onClick={() => setShowAuthForm(false)}
              className="auth-cancel-btn"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Main App */}
      <div className="main-container">
        {/* Header */}
        <header className="app-header">
          <div className="header-top">
            <div className="header-logo">
              <Database className="logo-icon" size={32} />
              <div>
                <h1 className="app-title">
                  Firebase Resume Builder
                </h1>
                <p className="app-subtitle">Cloud-powered resume management</p>
              </div>
            </div>
            
            <div className="header-actions">
              <button
                onClick={toggleTheme}
                className="theme-toggle-btn"
                title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              >
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </button>
              
              {user ? (
                <>
                  <div className="user-info">
                    <User size={18} />
                    <span>{user.email}</span>
                  </div>
<button
  onClick={promptAndSaveResume}
  disabled={saving}
  className="save-btn"
>
  {saving ? (
    <>
      <div className="btn-spinner"></div>
      Saving...
    </>
  ) : (
    <>
      <Save size={18} />
      Save to Cloud
    </>
  )}
</button>
                  
                  <button
                    onClick={createNewResume}
                    className="new-resume-btn"
                  >
                    <Plus size={18} />
                    New
                  </button>
                  
                  <button
                    onClick={handleLogout}
                    className="logout-btn"
                  >
                    <LogOut size={18} />
                    Logout
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setShowAuthForm(true)}
                  className="signin-btn"
                >
                  <LogIn size={18} />
                  Sign In to Save
                </button>
              )}
              
              <button
                onClick={() => setPreviewMode(!previewMode)}
                className="preview-toggle-btn"
              >
                {previewMode ? <Edit size={18} /> : <Eye size={18} />}
                {previewMode ? "Edit" : "Preview"}
              </button>
            </div>
          </div>

          {/* Resumes Management */}
          {user && (
            <div className="resumes-panel">
              <div className="resumes-header">
                <h3 className="resumes-title">
                  <FileText size={20} />
                  Your Cloud Resumes
                  <button 
                    onClick={() => setShowResumesPanel(!showResumesPanel)}
                    className="toggle-panel-btn"
                  >
                    {showResumesPanel ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </h3>
                <div className="resumes-actions">
                  <button
                    onClick={() => setShowResumeNameModal(true)}
                    className="new-resume-btn"
                  >
                    <Plus size={16} />
                    New Resume
                  </button>
                </div>
              </div>
              
              {showResumesPanel && (
                <div className="resumes-list">
                  <div className="resume-select-container">
                    <select
                      value={selectedResumeId}
                      onChange={(e) => {
                        setSelectedResumeId(e.target.value);
                        if (e.target.value !== "default") {
                          loadResumeData(user.uid, e.target.value);
                        } else {
                          createNewResume();
                        }
                      }}
                      className="resume-select"
                    >
                      <option value="default">Select a resume to load...</option>
                      {resumes.map(resume => (
                        <option key={resume.id} value={resume.id}>
                          {resume.name} (Updated: {new Date(resume.lastUpdated).toLocaleDateString()})
                        </option>
                      ))}
                    </select>
                    
                    <div className="resume-count">
                      {resumes.length} resume{resumes.length !== 1 ? 's' : ''} in cloud
                    </div>
                  </div>
                  
                  {resumes.length > 0 && (
                    <div className="resume-items-container">
                      <div className="resume-items-header">
                        <span>Recently Saved Resumes</span>
                      </div>
                      <div className="resume-items">
                        {resumes.slice(0, 3).map(resume => (
                          <div key={resume.id} className={`resume-item ${selectedResumeId === resume.id ? 'selected' : ''}`}>
                            <div className="resume-item-info">
                              <div className="resume-item-name">{resume.name}</div>
                              <div className="resume-item-preview">{resume.preview}</div>
                              <div className="resume-item-date">
                                Last saved: {new Date(resume.lastUpdated).toLocaleString()}
                              </div>
                            </div>
                            <div className="resume-item-actions">
                              <button
                                onClick={() => loadResumeData(user.uid, resume.id)}
                                className="load-resume-btn"
                              >
                                Load
                              </button>
                              <button
                                onClick={() => deleteResume(resume.id)}
                                className="delete-resume-btn"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Navigation */}
          <nav className="section-nav">
            {["personal", "experience", "education", "skills"].map((section) => (
              <button
                key={section}
                onClick={() => setActiveSection(section)}
                className={`nav-btn ${activeSection === section ? 'nav-btn-active' : ''}`}
              >
                {section.charAt(0).toUpperCase() + section.slice(1)}
              </button>
            ))}
          </nav>
        </header>

        {authError && (
          <div className="app-alert alert-error">
            <XCircle size={20} />
            {authError}
          </div>
        )}
        
        {authSuccess && (
          <div className="app-alert alert-success">
            <CheckCircle size={20} />
            {authSuccess}
          </div>
        )}

        <div className="content-grid">
          {/* Input Panel */}
          <div className="input-panel">
            <h2 className="panel-title">
              <Edit className="title-icon" />
              {previewMode ? "Preview Mode" : "Edit Resume"}
              {selectedResumeId !== "default" && (
                <span className="resume-badge">
                  {resumes.find(r => r.id === selectedResumeId)?.name || "Saved Resume"}
                </span>
              )}
            </h2>

            {!previewMode ? (
              <div className="form-container">
                {activeSection === "personal" && (
                  <div className="personal-section">
                    <div className="section-header">
                      <h3 className="section-title">
                        <User size={20} />
                        Personal Information
                      </h3>
                      
                      {/* Profile Photo Upload */}
                      <div>
                        <input
                          type="file"
                          id="photo-upload"
                          accept="image/*"
                          className="photo-upload-input"
                          onChange={(e) => {
                            const file = e.target.files[0];
                            if (file) uploadProfilePhoto(file);
                          }}
                          disabled={uploadingPhoto}
                        />
                        <label
                          htmlFor="photo-upload"
                          className={`photo-upload-label ${uploadingPhoto ? 'uploading' : ''}`}
                        >
                          {uploadingPhoto ? (
                            <>
                              <div className="upload-spinner"></div>
                              Uploading...
                            </>
                          ) : (
                            <>
                              <Upload size={16} />
                              Upload Photo
                            </>
                          )}
                        </label>
                      </div>
                    </div>
                    
                    {data.personalInfo.photoUrl && (
                      <div className="photo-preview-container">
                        <img
                          src={data.personalInfo.photoUrl}
                          alt="Profile"
                          className="profile-photo"
                        />
                      </div>
                    )}
                    
                    <input
                      className="form-input"
                      placeholder="Full Name"
                      value={data.personalInfo.name}
                      onChange={(e) => handlePersonalChange("name", e.target.value)}
                    />
                    <input
                      className="form-input"
                      placeholder="Professional Title"
                      value={data.personalInfo.title}
                      onChange={(e) => handlePersonalChange("title", e.target.value)}
                    />
                    <div className="form-grid">
                      <input
                        className="form-input"
                        placeholder="Email"
                        value={data.personalInfo.email}
                        onChange={(e) => handlePersonalChange("email", e.target.value)}
                      />
                      <input
                        className="form-input"
                        placeholder="Phone"
                        value={data.personalInfo.phone}
                        onChange={(e) => handlePersonalChange("phone", e.target.value)}
                      />
                    </div>
                    <input
                      className="form-input"
                      placeholder="Location"
                      value={data.personalInfo.location}
                      onChange={(e) => handlePersonalChange("location", e.target.value)}
                    />
                    <input
                      className="form-input"
                      placeholder="Website/Portfolio"
                      value={data.personalInfo.website}
                      onChange={(e) => handlePersonalChange("website", e.target.value)}
                    />
                    <textarea
                      className="form-textarea"
                      placeholder="Professional Summary"
                      value={data.personalInfo.summary}
                      onChange={(e) => handlePersonalChange("summary", e.target.value)}
                    />
                  </div>
                )}

                {activeSection === "experience" && (
                  <div className="experience-section">
                    <div className="section-header">
                      <h3 className="section-title">
                        <Briefcase size={20} />
                        Experience
                      </h3>
                      <button
                        onClick={addExperience}
                        className="add-btn"
                      >
                        <Plus size={18} />
                        Add Experience
                      </button>
                    </div>
                    {data.experience.map((exp, index) => (
                      <div key={exp.id} className="experience-item">
                        <div className="item-header">
                          <h4 className="item-title">Experience #{index + 1}</h4>
                          {data.experience.length > 1 && (
                            <button
                              onClick={() => removeExperience(exp.id)}
                              className="remove-btn"
                            >
                              <Trash2 size={18} />
                            </button>
                          )}
                        </div>
                        <input
                          className="form-input"
                          placeholder="Position"
                          value={exp.position}
                          onChange={(e) => updateExperience(exp.id, "position", e.target.value)}
                        />
                        <input
                          className="form-input"
                          placeholder="Company"
                          value={exp.company}
                          onChange={(e) => updateExperience(exp.id, "company", e.target.value)}
                        />
                        <input
                          className="form-input"
                          placeholder="Duration (e.g., 2020-2023)"
                          value={exp.duration}
                          onChange={(e) => updateExperience(exp.id, "duration", e.target.value)}
                        />
                        <textarea
                          className="form-textarea"
                          placeholder="Description"
                          value={exp.description}
                          onChange={(e) => updateExperience(exp.id, "description", e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {activeSection === "education" && (
                  <div className="education-section">
                    <div className="section-header">
                      <h3 className="section-title">
                        <GraduationCap size={20} />
                        Education
                      </h3>
                      <button
                        onClick={addEducation}
                        className="add-btn"
                      >
                        <Plus size={18} />
                        Add Education
                      </button>
                    </div>
                    {data.education.map((edu) => (
                      <div key={edu.id} className="education-item">
                        <input
                          className="form-input"
                          placeholder="Degree"
                          value={edu.degree}
                          onChange={(e) => updateEducation(edu.id, "degree", e.target.value)}
                        />
                        <input
                          className="form-input"
                          placeholder="Institution"
                          value={edu.institution}
                          onChange={(e) => updateEducation(edu.id, "institution", e.target.value)}
                        />
                        <input
                          className="form-input"
                          placeholder="Year"
                          value={edu.year}
                          onChange={(e) => updateEducation(edu.id, "year", e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {activeSection === "skills" && (
                  <div className="skills-section">
                    <h3 className="section-title">
                      <Award size={20} />
                      Skills
                    </h3>
                    <div className="skill-input-container">
                      <input
                        className="skill-input"
                        placeholder="Add a skill"
                        value={data.currentSkill}
                        onChange={(e) => setData(prev => ({ ...prev, currentSkill: e.target.value }))}
                        onKeyPress={(e) => e.key === 'Enter' && addSkill()}
                      />
                      <button
                        onClick={addSkill}
                        className="skill-add-btn"
                      >
                        <Plus size={20} />
                      </button>
                    </div>
                    <div className="skills-list">
                      {data.skills.length > 0 ? (
                        data.skills.map((skill, index) => (
                          <div
                            key={index}
                            className="skill-tag"
                          >
                            {skill}
                            <button
                              onClick={() => removeSkill(index)}
                              className="skill-remove-btn"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))
                      ) : (
                        <p className="no-skills-message">No skills added yet. Add some skills above.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="preview-mode-placeholder">
                <Eye size={48} className="preview-icon" />
                <p className="preview-text">Preview Mode Active</p>
                <p className="preview-subtext">Switch to edit mode to make changes</p>
              </div>
            )}
          </div>

          {/* Live Preview Panel */}
          <div className="preview-panel">
            <div className="preview-header">
              <h2 className="panel-title">
                <Eye className="title-icon preview" />
                Live Preview
              </h2>
              
              <div className="export-actions">
                <button
                  onClick={downloadResume}
                  className="export-btn json"
                >
                  <Download size={16} />
                  JSON
                </button>
                <button
                  onClick={exportAsPDF}
                  disabled={generatingPDF}
                  className="export-btn pdf"
                >
                  {generatingPDF ? (
                    <>
                      <Loader2 className="animate-spin" size={16} />
                      Generating...
                    </>
                  ) : (
                    <>
                      <FileText size={16} />
                      PDF
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="resume-preview">
              {/* Header with photo */}
              <div className="preview-header-section">
                <div className="preview-profile">
                  {data.personalInfo.photoUrl && (
                    <img
                      src={data.personalInfo.photoUrl}
                      alt="Profile"
                      className="preview-photo"
                    />
                  )}
                  <div className="preview-info">
                    <h1 className="preview-name">
                      {data.personalInfo.name || "Your Name"}
                    </h1>
                    <p className="preview-title">
                      {data.personalInfo.title || "Professional Title"}
                    </p>
                    <div className="preview-contact">
                      {data.personalInfo.email && (
                        <span className="contact-item">
                          <Mail size={16} />
                          {data.personalInfo.email}
                        </span>
                      )}
                      {data.personalInfo.phone && (
                        <span className="contact-item">
                          <Phone size={16} />
                          {data.personalInfo.phone}
                        </span>
                      )}
                      {data.personalInfo.location && (
                        <span className="contact-item">
                          <MapPin size={16} />
                          {data.personalInfo.location}
                        </span>
                      )}
                      {data.personalInfo.website && (
                        <span className="contact-item">
                          <Globe size={16} />
                          {data.personalInfo.website}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Summary */}
              {data.personalInfo.summary && (
                <div className="preview-section">
                  <h2 className="section-title-preview">
                    <User size={20} />
                    Summary
                  </h2>
                  <p className="preview-summary">
                    {data.personalInfo.summary}
                  </p>
                </div>
              )}

              {/* Experience */}
              <div className="preview-section">
                <h2 className="section-title-preview">
                  <Briefcase size={20} />
                  Experience
                </h2>
                {data.experience.map((exp, index) => (
                  <div key={index} className="preview-item">
                    <h3 className="preview-item-title">{exp.position || "Position"}</h3>
                    <p className="preview-item-subtitle">
                      {exp.company || "Company"} • {exp.duration || "Duration"}
                    </p>
                    <p className="preview-item-description">
                      {exp.description || "Description of your role and achievements..."}
                    </p>
                  </div>
                ))}
              </div>

              {/* Education */}
              <div className="preview-section">
                <h2 className="section-title-preview">
                  <GraduationCap size={20} />
                  Education
                </h2>
                {data.education.map((edu, index) => (
                  <div key={index} className="preview-education-item">
                    <h3 className="preview-degree">{edu.degree || "Degree"}</h3>
                    <p className="preview-education-details">{edu.institution || "Institution"} • {edu.year || "Year"}</p>
                  </div>
                ))}
              </div>

              {/* Skills */}
              <div className="preview-section">
                <h2 className="section-title-preview">
                  <Award size={20} />
                  Skills
                </h2>
                <div className="preview-skills">
                  {data.skills.length > 0 ? (
                    data.skills.map((skill, index) => (
                      <span
                        key={index}
                        className="preview-skill-tag"
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <p className="no-skills-text">Add skills to see them here</p>
                  )}
                </div>
              </div>

              {/* Cloud Status */}
              {user && selectedResumeId !== "default" && (
                <div className="cloud-status">
                  <div className="status-info">
                    <div className="status-left">
                      <Database size={16} />
                      <span>Saved to Cloud</span>
                      {data.lastUpdated && (
                        <span className="last-updated">
                          Last saved: {new Date(data.lastUpdated).toLocaleString()}
                        </span>
                      )}
                    </div>
                    <div className="status-right">
                      <Shield size={16} />
                      <span>Cloud Backup Active</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="app-footer">
          <div className="footer-features">
            <span className="feature-item">
              <Database size={14} />
              Firebase Realtime Database
            </span>
            <span className="feature-item">
              <Shield size={14} />
              Secure Authentication
            </span>
            <span className="feature-item">
              <Upload size={14} />
              Cloud Storage
            </span>
          </div>
          <p className="footer-text">Your data is securely stored in Google Firebase</p>
          {!user && (
            <p className="footer-signin">
              <button 
                onClick={() => setShowAuthForm(true)}
                className="signin-link"
              >
                Sign in
              </button> to save your resume across devices
            </p>
          )}
        </footer>
      </div>
    </div>
  );
}