/**
 * Модуль аутентификации для платформы волонтерства
 * Обрабатывает вход, регистрацию и поддержание состояния аутентификации
 * 
 * Authentication module for the volunteering platform
 * Handles login, registration, and maintaining auth state
 */

// Хранение токенов аутентификации и информации о пользователе
// Store auth tokens and user info
let authToken = localStorage.getItem('authToken');
let userRole = localStorage.getItem('userRole');

// Для обратной совместимости с модулями, которые используют 'token'
// (используется в коде WebSocket)
// For backward compatibility with modules that use 'token'
// (used in WebSocket code)
if (authToken) {
    localStorage.setItem('token', authToken);
}

/**
 * Проверка аутентификации пользователя
 * @returns {boolean} True если пользователь аутентифицирован, иначе false
 * 
 * Check if the user is authenticated
 * @returns {boolean} True if authenticated, false otherwise
 */
function isAuthenticated() {
    return !!authToken;
}

/**
 * Получение роли текущего пользователя
 * @returns {string|null} Роль пользователя или null если не аутентифицирован
 * 
 * Get the current user's role
 * @returns {string|null} User role or null if not authenticated
 */
function getUserRole() {
    return userRole;
}

/**
 * Установка данных аутентификации после успешного входа/регистрации
 * @param {string} token - JWT токен
 * @param {string} role - Роль пользователя (admin, moderator, volunteer, organization)
 * 
 * Set authentication data after successful login/registration
 * @param {string} token - JWT token
 * @param {string} role - User role (admin, moderator, volunteer, organization)
 */
function setAuthData(token, role) {
    authToken = token;
    userRole = role;
    localStorage.setItem('authToken', token);
    localStorage.setItem('userRole', role);

    // Синхронизируем с 'token' для обратной совместимости с WebSocket
    // Synchronize with 'token' for backward compatibility with WebSocket
    localStorage.setItem('token', token);
}

/**
 * Очистка данных аутентификации при выходе из системы
 * 
 * Clear authentication data on logout
 */
function clearAuthData() {
    authToken = null;
    userRole = null;
    localStorage.removeItem('authToken');
    localStorage.removeItem('userRole');

    // Удаляем также 'token' для WebSocket
    localStorage.removeItem('token');
}

/**
 * Get dashboard URL based on user role
 * @param {string} role - User role
 * @returns {string} Dashboard URL
 */
function getDashboardUrl(role) {
    switch (role) {
        case 'admin':
            return '/admin';
        case 'moderator':
            return '/moderator';
        case 'volunteer':
            return '/volunteer';
        case 'organization':
            return '/organization';
        default:
            return '/';
    }
}

/**
 * Redirect to the appropriate dashboard based on user role
 * @param {string} role - User role
 */
function redirectToDashboard(role) {
    const dashboardUrl = getDashboardUrl(role);
    window.location.href = dashboardUrl;
}

/**
 * Update navigation based on authentication status
 */
function updateNavigation() {
    const authSection = document.getElementById('nav-auth-section');

    if (!authSection) return;

    if (isAuthenticated()) {
        let dashboardUrl = getDashboardUrl(userRole);

        authSection.innerHTML = `
            <li class="nav-item">
                <a class="nav-link" href="${dashboardUrl}">
                    <i class="fas fa-tachometer-alt"></i> Dashboard
                </a>
            </li>
            <li class="nav-item">
                <a class="nav-link" href="#" id="logout-link">
                    <i class="fas fa-sign-out-alt"></i> Logout
                </a>
            </li>
        `;

        // Add logout event listener
        document.getElementById('logout-link').addEventListener('click', (e) => {
            e.preventDefault();
            logout();
        });
    } else {
        authSection.innerHTML = `
            <li class="nav-item">
                <a class="nav-link" href="/login">
                    <i class="fas fa-sign-in-alt"></i> Login
                </a>
            </li>
            <li class="nav-item">
                <a class="nav-link" href="/register">
                    <i class="fas fa-user-plus"></i> Register
                </a>
            </li>
        `;
    }
}

/**
 * Perform user login
 * @param {string} username - User's username
 * @param {string} password - User's password
 * @returns {Promise} Promise resolving with login response
 */
async function login(username, password) {
    try {
        console.log('Login attempt for username:', username);
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();
        console.log('Login response:', data);

        if (!response.ok) {
            throw new Error(data.error || 'Login failed');
        }

        setAuthData(data.token, data.role);

        // Directly redirect to the appropriate dashboard based on role
        const dashboardUrl = getDashboardUrl(data.role);
        console.log('Redirecting to dashboard:', dashboardUrl);

        return {
            ...data,
            dashboardUrl // Add dashboardUrl to the response for the login page to use
        };
    } catch (error) {
        console.error('Login error:', error);
        throw error;
    }
}

/**
 * Register a new volunteer
 * @param {Object} volunteerData - Volunteer registration data
 * @returns {Promise} Promise resolving with registration response
 */
async function registerVolunteer(volunteerData) {
    try {
        console.log('Registering volunteer:', volunteerData);
        const response = await fetch('/api/auth/register/volunteer', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(volunteerData)
        });

        const data = await response.json();
        console.log('Volunteer registration response:', data);

        if (!response.ok) {
            throw new Error(data.error || 'Volunteer registration failed');
        }

        setAuthData(data.token, data.role);

        // Add dashboard URL to response
        const dashboardUrl = getDashboardUrl(data.role);
        console.log('Redirecting to dashboard:', dashboardUrl);

        return {
            ...data,
            dashboardUrl
        };
    } catch (error) {
        console.error('Volunteer registration error:', error);
        throw error;
    }
}

/**
 * Register a new organization
 * @param {Object} organizationData - Organization registration data
 * @returns {Promise} Promise resolving with registration response
 */
async function registerOrganization(organizationData) {
    try {
        console.log('Registering organization:', organizationData);
        const response = await fetch('/api/auth/register/organization', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(organizationData)
        });

        const data = await response.json();
        console.log('Organization registration response:', data);

        if (!response.ok) {
            throw new Error(data.error || 'Organization registration failed');
        }

        setAuthData(data.token, data.role);

        // Add dashboard URL to response
        const dashboardUrl = getDashboardUrl(data.role);
        console.log('Redirecting to dashboard:', dashboardUrl);

        return {
            ...data,
            dashboardUrl
        };
    } catch (error) {
        console.error('Organization registration error:', error);
        throw error;
    }
}

/**
 * Logout the current user
 */
function logout() {
    clearAuthData();
    window.location.href = '/';
}

/**
 * Make an authenticated API request
 * @param {string} url - The API endpoint URL
 * @param {Object} options - Fetch options (method, body, etc.)
 * @returns {Promise} Promise resolving with fetch response
 */
async function apiRequest(url, options = {}) {
    if (!isAuthenticated()) {
        throw new Error('Authentication required');
    }

    // Set up headers with authentication token
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
        ...(options.headers || {})
    };

    try {
        console.log('API Request:', url, options);
        const response = await fetch(url, {
            ...options,
            headers
        });

        // Handle 401 Unauthorized (expired token)
        if (response.status === 401) {
            clearAuthData();
            window.location.href = '/login?expired=true';
            throw new Error('Session expired. Please login again.');
        }

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Request failed with status ${response.status}`);
        }

        // Parse JSON response
        const data = await response.json().catch(() => ({}));
        console.log('API Response:', data);
        return data;
    } catch (error) {
        console.error('API request error:', error);
        throw error;
    }
}

/**
 * Check if user is authorized for a specific role
 * Redirects to login page if not authenticated
 * Redirects to home page if authenticated but wrong role
 * @param {string|Array} requiredRoles - Required role(s) for the page
 * @returns {boolean} True if authorized, false otherwise (after redirect)
 */
function checkAuthorization(requiredRoles) {
    if (!isAuthenticated()) {
        window.location.href = '/login?redirect=' + encodeURIComponent(window.location.pathname);
        return false;
    }

    // Convert single role to array for easier checking
    const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];

    // Admin has access to everything
    if (userRole === 'admin') {
        return true;
    }

    // Check if user has one of the required roles
    if (!roles.includes(userRole)) {
        window.location.href = '/';
        return false;
    }

    return true;
}

// Initialize by checking token validity
document.addEventListener('DOMContentLoaded', async () => {
    if (isAuthenticated()) {
        try {
            // Make a simple authenticated request to check token validity
            const response = await fetch('/api/auth/validate', {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            });

            if (!response.ok) {
                clearAuthData();
            }
        } catch (error) {
            // If the request fails, clear auth data
            console.error('Token validation error:', error);
            clearAuthData();
        } finally {
            updateNavigation();
        }
    }
});
