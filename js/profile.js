import {auth, db } from './firebase.js';

const profileModal = document.getElementById('profileModal');
const profileModalClose = document.getElementById('closeProfileModal');
const profileContent = document.getElementById('profileContent');

const profileName = document.getElementById('profileName');
const profileEmail = document.getElementById('profileEmail');
const profileRegion = document.getElementById('profileRegion');
const profileLastActive = document.getElementById('profileLastActive');


const getUserData = (userId) => {
    

// Function to open the profile modal and load user data
function openProfileModal(userId) {
    // Fetch user data (this is a placeholder, replace with actual data fetching logic)
    const userData = getUserData(userId);
    if (userData) {
        profileName.textContent = userData.name;
        profileEmail.textContent = userData.email;
        profileRegion.textContent = userData.region;
        profileLastActive.textContent = new Date(userData.lastActive).toLocaleString();
        profileModal.style.display = 'block';
    }
}

// Function to close the profile modal
profileModalClose.onclick = function() {
    profileModal.style.display = 'none';
}
window.onclick = function(event) {
    if (event.target == profileModal) {
        profileModal.style.display = 'none';
    }
}
