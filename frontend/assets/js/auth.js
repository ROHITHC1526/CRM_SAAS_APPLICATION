/**
 * Auth Client Controller.
 * Binds DOM triggers for Login and Registration forms, runs client-side 
 * security validations, displays real-time password gauges, and configures
 * local storage authorization values.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Check if user is already logged in, redirect them to dashboard directly
  const token = localStorage.getItem('crm_token');
  const user = localStorage.getItem('crm_user');
  if (token && user) {
    // Only redirect if on login or register page
    const path = window.location.pathname;
    if (path.includes('login.html') || path.includes('register.html')) {
      window.location.href = '/pages/dashboard.html';
      return;
    }
  }

  // Handle Toast popups on page parameters loading (e.g. Session Expired, Logged Out)
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('expired') === 'true') {
    Toast.warning('Your session has expired. Please sign in again.');
  } else if (urlParams.get('logout') === 'true') {
    Toast.success('Logged out successfully. Have a great day!');
  }

  // ==========================================
  // 1. Password Visibility Toggle
  // ==========================================
  const togglePasswordBtns = document.querySelectorAll('#btn-toggle-password');
  togglePasswordBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const passwordInput = btn.previousElementSibling;
      const eyeIcon = btn.querySelector('i');
      
      if (passwordInput && passwordInput.type === 'password') {
        passwordInput.type = 'text';
        eyeIcon.className = 'fa-regular fa-eye-slash';
        btn.setAttribute('title', 'Hide Password');
      } else if (passwordInput) {
        passwordInput.type = 'password';
        eyeIcon.className = 'fa-regular fa-eye';
        btn.setAttribute('title', 'Show Password');
      }
    });
  });

  // ==========================================
  // 2. Real-Time Password Strength Meter (Register Page)
  // ==========================================
  const passwordInput = document.getElementById('register-password');
  const strengthContainer = document.getElementById('strength-container');
  const strengthBarFill = document.getElementById('strength-bar-fill');
  const strengthText = document.getElementById('strength-text');
  const strengthIndicator = document.getElementById('strength-indicator');

  if (passwordInput && strengthContainer) {
    passwordInput.addEventListener('input', () => {
      const val = passwordInput.value;
      if (!val) {
        strengthContainer.classList.add('d-none');
        return;
      }
      
      strengthContainer.classList.remove('d-none');
      
      // Calculate strength score
      let score = 0;
      if (val.length >= 6) score += 1;
      if (/[0-9]/.test(val)) score += 1;
      if (/[A-Z]/.test(val)) score += 1;
      if (/[^A-Za-z0-9]/.test(val)) score += 1;

      // Map scores to GUI changes
      let width = '0%';
      let color = 'var(--color-danger)';
      let label = 'Weak';
      
      if (score === 1) {
        width = '25%';
      } else if (score === 2) {
        width = '50%';
        color = 'var(--color-warning)';
        label = 'Fair';
      } else if (score === 3) {
        width = '75%';
        color = '#3B82F6'; // Info blue
        label = 'Good';
      } else if (score === 4) {
        width = '100%';
        color = 'var(--color-success)';
        label = 'Strong';
      }

      strengthBarFill.style.width = width;
      strengthBarFill.style.backgroundColor = color;
      strengthIndicator.textContent = label;
      strengthIndicator.style.color = color;
    });
  }

  // ==========================================
  // 3. User Login Submitting
  // ==========================================
  const loginForm = document.getElementById('form-login');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const emailInput = document.getElementById('login-email');
      const passInput = document.getElementById('login-password');
      const submitBtn = document.getElementById('btn-login-submit');

      let isValid = true;

      // Simple email pattern check
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailInput.value || !emailRegex.test(emailInput.value)) {
        markInputInvalid(emailInput);
        isValid = false;
      } else {
        markInputValid(emailInput);
      }

      if (!passInput.value || passInput.value.length < 6) {
        markInputInvalid(passInput);
        isValid = false;
      } else {
        markInputValid(passInput);
      }

      if (!isValid) {
        Toast.warning('Please enter valid email and password (minimum 6 characters).');
        return;
      }

      // Execute Network Call
      try {
        Loader.btnSubmitLoading(submitBtn, true, 'Sign In to Account');
        
        const payload = {
          email: emailInput.value.trim(),
          password: passInput.value,
        };

        const res = await api.post('/auth/login', payload);
        
        // Save Token & User profile
        localStorage.setItem('crm_token', res.data.token);
        localStorage.setItem('crm_user', JSON.stringify(res.data.user));
        
        Toast.success(res.message || 'Access granted. Redirecting to workspace...');
        
        setTimeout(() => {
          window.location.href = '/pages/dashboard.html';
        }, 1200);

      } catch (err) {
        Toast.error(err.message || 'Login failed. Please check your credentials.');
        // Trigger visual error shake
        loginForm.classList.add('animate-shake');
        setTimeout(() => loginForm.classList.remove('animate-shake'), 400);
      } finally {
        Loader.btnSubmitLoading(submitBtn, false, 'Sign In to Account');
      }
    });
  }

  // ==========================================
  // 4. User Registration Submitting
  // ==========================================
  const registerForm = document.getElementById('form-register');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const nameInput = document.getElementById('register-name');
      const emailInput = document.getElementById('register-email');
      const phoneInput = document.getElementById('register-phone');
      const deptInput = document.getElementById('register-dept');
      const passInput = document.getElementById('register-password');
      const confirmInput = document.getElementById('register-confirm-password');
      const submitBtn = document.getElementById('btn-register-submit');

      let isValid = true;

      if (!nameInput.value.trim()) {
        markInputInvalid(nameInput);
        isValid = false;
      } else {
        markInputValid(nameInput);
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailInput.value || !emailRegex.test(emailInput.value)) {
        markInputInvalid(emailInput);
        isValid = false;
      } else {
        markInputValid(emailInput);
      }

      if (!passInput.value || passInput.value.length < 6) {
        markInputInvalid(passInput);
        isValid = false;
      } else {
        markInputValid(passInput);
      }

      if (confirmInput.value !== passInput.value || !confirmInput.value) {
        markInputInvalid(confirmInput);
        isValid = false;
      } else {
        markInputValid(confirmInput);
      }

      if (!isValid) {
        Toast.warning('Please correct the validation errors on the form.');
        return;
      }

      // Execute Network Call
      try {
        Loader.btnSubmitLoading(submitBtn, true, 'Create Free Account');
        
        const payload = {
          name: nameInput.value.trim(),
          email: emailInput.value.trim(),
          phone: phoneInput.value.trim(),
          department: deptInput.value.trim(),
          password: passInput.value,
        };

        const res = await api.post('/auth/register', payload);
        
        // Save Token & User profile
        localStorage.setItem('crm_token', res.data.token);
        localStorage.setItem('crm_user', JSON.stringify(res.data.user));
        
        Toast.success('Workspace created successfully! Preparing dashboard...');
        
        setTimeout(() => {
          window.location.href = '/pages/dashboard.html';
        }, 1200);

      } catch (err) {
        Toast.error(err.message || 'Registration failed. A user with this email may already exist.');
        registerForm.classList.add('animate-shake');
        setTimeout(() => registerForm.classList.remove('animate-shake'), 400);
      } finally {
        Loader.btnSubmitLoading(submitBtn, false, 'Create Free Account');
      }
    });
  }
});

// Helper validation functions for styling borders
function markInputInvalid(inputElement) {
  const container = inputElement.parentElement;
  if (container) {
    container.classList.add('invalid');
    container.classList.remove('valid');
    // Shake the individual input
    container.classList.add('animate-shake');
    setTimeout(() => container.classList.remove('animate-shake'), 300);
  }
}

function markInputValid(inputElement) {
  const container = inputElement.parentElement;
  if (container) {
    container.classList.add('valid');
    container.classList.remove('invalid');
  }
}
