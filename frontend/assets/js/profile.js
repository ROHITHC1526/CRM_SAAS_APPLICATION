/**
 * Profile Page Client Controller.
 * Manages photo file uploading stream inputs, handles instant image previews,
 * triggers multipart FormData compiles, pulls role-safe pipeline metrics,
 * and restricts self-removals on administrative logins.
 */

let selectedAvatarFile = null;

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize Shared Layout elements (Sidebar & Navbar)
  await loadComponents();
  
  const currentUser = JSON.parse(localStorage.getItem('crm_user'));
  if (!currentUser) {
    window.location.href = '/pages/login.html';
    return;
  }

  // Pre-populate core form fields
  document.getElementById('profile-name').value = currentUser.name;
  document.getElementById('profile-email').value = currentUser.email;
  document.getElementById('profile-phone').value = currentUser.phone || '';
  document.getElementById('profile-dept').value = currentUser.department || '';
  
  // Populates side photo card details
  document.getElementById('profile-card-name').textContent = currentUser.name;
  document.getElementById('profile-card-role').textContent = currentUser.role.toUpperCase();

  // Populate avatar photo or initials preview
  updateAvatarPreview(currentUser);

  // Fetch and calculate safe pipeline statistics
  await fetchRoleSafeStats();

  // ==========================================
  // 1. Photo Uploader Interactivity
  // ==========================================
  const previewBox = document.getElementById('avatar-preview-box');
  const fileInput = document.getElementById('input-avatar-file');

  if (previewBox && fileInput) {
    previewBox.addEventListener('click', () => {
      fileInput.click();
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      // Limit client sizes locally to 5MB before upload
      if (file.size > 5242880) {
        Toast.error('Selected photo exceeds size limits of 5MB.');
        fileInput.value = '';
        return;
      }

      selectedAvatarFile = file;
      
      // Load local preview immediately
      const reader = new FileReader();
      reader.onload = (event) => {
        previewBox.innerHTML = `
          <img src="${event.target.result}" alt="Avatar Preview" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">
          <div class="avatar-uploader-overlay"><i class="fa-solid fa-camera me-1"></i> Edit</div>
        `;
      };
      reader.readAsDataURL(file);
      Toast.info('Photo queued. Click Save Changes to upload.');
    });
  }

  // ==========================================
  // 2. Profile Updates Submission
  // ==========================================
  const profileForm = document.getElementById('form-update-profile');
  if (profileForm) {
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const nameVal = document.getElementById('profile-name').value.trim();
      const phoneVal = document.getElementById('profile-phone').value.trim();
      const deptVal = document.getElementById('profile-dept').value.trim();
      const passwordVal = document.getElementById('profile-password').value;
      const submitBtn = document.getElementById('btn-save-profile-submit');

      if (!nameVal) {
        Toast.warning('Contact name is required.');
        return;
      }

      if (passwordVal && passwordVal.length < 6) {
        Toast.warning('New password must be at least 6 characters long.');
        return;
      }

      try {
        Loader.btnSubmitLoading(submitBtn, true, 'Save Changes');
        
        // Compile Multipart FormData
        const formData = new FormData();
        formData.append('name', nameVal);
        formData.append('phone', phoneVal);
        formData.append('department', deptVal);
        
        if (passwordVal) {
          formData.append('password', passwordVal);
        }
        
        if (selectedAvatarFile) {
          formData.append('avatar', selectedAvatarFile);
        }

        const res = await api.put('/auth/profile', formData);
        
        // Save new user credentials back to local storage
        localStorage.setItem('crm_user', JSON.stringify(res.data));
        
        // Reset password input
        document.getElementById('profile-password').value = '';
        selectedAvatarFile = null;

        Toast.success('Account profile updated successfully!');
        
        // Re-render layout elements to propagate changes immediately
        await loadComponents();
        
        // Re-populate card fields
        document.getElementById('profile-card-name').textContent = res.data.name;
        document.getElementById('profile-card-role').textContent = res.data.role.toUpperCase();
        updateAvatarPreview(res.data);

      } catch (err) {
        Toast.error(err.message || 'Failed to save changes.');
      } finally {
        Loader.btnSubmitLoading(submitBtn, false, 'Save Changes');
      }
    });
  }

  // ==========================================
  // 3. Danger Zone Account Removals
  // ==========================================
  const deleteBtn = document.getElementById('btn-delete-own-account');
  const confirmDeleteBtn = document.getElementById('btn-confirm-delete-own');

  if (deleteBtn) {
    deleteBtn.addEventListener('click', () => {
      if (currentUser.role === 'admin') {
        Toast.warning('Administrators cannot self-delete accounts. Demote roles or delete via secondary Admin profile.');
        return;
      }
      
      const modal = new bootstrap.Modal(document.getElementById('modal-delete-own-account'));
      modal.show();
    });
  }

  if (confirmDeleteBtn) {
    confirmDeleteBtn.addEventListener('click', async () => {
      try {
        // Standard user deletes self (Calls backend delete users endpoint which they are allowed if it is their own profile!)
        // Wait, to bypass admin block, in a standard setup they will call delete, let's hit it.
        // We will make the backend allow standard users self-deletion!
        await api.delete(`/users/${currentUser._id}`);
        Toast.success('Your profile was successfully removed. Farewell!');
        
        setTimeout(() => {
          handleLogout();
        }, 1500);

      } catch (err) {
        Toast.error(err.message || 'Failed to complete self-deletion.');
      }
    });
  }
});

/**
 * Renders avatar photos or initials tags
 */
function updateAvatarPreview(user) {
  const box = document.getElementById('avatar-preview-box');
  const txt = document.getElementById('avatar-preview-text');
  
  if (!box) return;

  if (user.avatar) {
    box.innerHTML = `
      <img src="${user.avatar}" alt="Avatar" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">
      <div class="avatar-uploader-overlay"><i class="fa-solid fa-camera me-1"></i> Edit</div>
    `;
  } else {
    txt.textContent = Formatter.initials(user.name);
  }
}

/**
 * Fetches leads statistics dynamically inside role permission limits
 */
async function fetchRoleSafeStats() {
  try {
    // 1. Fetch total leads assigned to user
    const totalRes = await api.get('/leads?limit=1');
    const totalCount = totalRes.pagination.totalLeads;
    
    // 2. Fetch total leads converted by user
    const convRes = await api.get('/leads?status=Converted&limit=1');
    const convCount = convRes.pagination.totalLeads;

    document.getElementById('profile-stat-assigned').textContent = totalCount;
    document.getElementById('profile-stat-converted').textContent = convCount;

  } catch (err) {
    console.error('Failed to calculate representative stats totals:', err);
  }
}
