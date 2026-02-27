/**
 * Location autocomplete functionality for the volunteering platform
 */

// List of countries in Russian
const countries = [
    "Россия", "Украина", "Беларусь", "Казахстан", "Армения", 
    "Азербайджан", "Грузия", "Молдова", "Таджикистан",
    "Узбекистан", "Киргизия", "Туркменистан", "Латвия", 
    "Литва", "Эстония", "США", "Канада", "Великобритания", 
    "Германия", "Франция", "Италия", "Испания", "Португалия", 
    "Китай", "Япония", "Индия", "Бразилия", "Австралия"
];

// Major Russian cities
const russianCities = [
    "Москва", "Санкт-Петербург", "Новосибирск", "Екатеринбург", 
    "Казань", "Нижний Новгород", "Челябинск", "Омск", "Самара", 
    "Ростов-на-Дону", "Уфа", "Красноярск", "Воронеж", "Пермь", 
    "Волгоград", "Краснодар", "Саратов", "Тюмень", "Тольятти", 
    "Ижевск", "Барнаул", "Иркутск", "Ульяновск", "Хабаровск", 
    "Ярославль", "Владивосток", "Махачкала", "Томск", "Оренбург",
    "Астрахань"  // Добавлен город Астрахань
];

// Streets in Astrakhan
const astrakhanStreets = [
    "Улица Ленина", "Улица Кирова", "Улица Бакинская", "Улица Свердлова", 
    "Улица Савушкина", "Улица Татищева", "Улица Софьи Перовской", 
    "Улица Яблочкова", "Улица Адмиралтейская", "Улица Красная Набережная",
    "Улица Николая Островского", "Улица Бабушкина", "Улица Боевая", 
    "Улица Куликова", "Проспект Губернатора Анатолия Гужвина"
];

// Major international cities
const internationalCities = [
    "Нью-Йорк", "Лос-Анджелес", "Чикаго", "Хьюстон", "Торонто", 
    "Монреаль", "Ванкувер", "Лондон", "Манчестер", "Берлин", 
    "Мюнхен", "Париж", "Марсель", "Рим", "Милан", "Мадрид", 
    "Барселона", "Лиссабон", "Пекин", "Шанхай", "Токио", 
    "Осака", "Нью-Дели", "Мумбаи", "Рио-де-Жанейро", "Сан-Паулу", 
    "Сидней", "Мельбурн"
];

// Combined list of all locations for autocomplete
const allLocations = [...countries, ...russianCities, ...internationalCities];

/**
 * Initialize location autocomplete functionality for input fields
 * @param {string} inputSelector - CSS selector for location input fields
 */
function initLocationAutocomplete(inputSelector = '.location-input') {
    const locationInputs = document.querySelectorAll(inputSelector);

    locationInputs.forEach(input => {
        // Create a wrapper around the input field for positioning the dropdown
        const wrapper = document.createElement('div');
        wrapper.className = 'autocomplete-wrapper';
        input.parentNode.insertBefore(wrapper, input);
        wrapper.appendChild(input);

        // Create the dropdown container
        const dropdownContainer = document.createElement('div');
        dropdownContainer.className = 'autocomplete-dropdown';
        wrapper.appendChild(dropdownContainer);

        // Main locations dropdown (countries and cities)
        const locationsDropdown = document.createElement('div');
        locationsDropdown.className = 'autocomplete-locations';
        dropdownContainer.appendChild(locationsDropdown);

        // Additional dropdown for Astrakhan streets
        const streetsDropdown = document.createElement('div');
        streetsDropdown.className = 'autocomplete-streets';
        streetsDropdown.style.display = 'none';
        dropdownContainer.appendChild(streetsDropdown);

        // Add header for the streets dropdown
        const streetsHeader = document.createElement('div');
        streetsHeader.className = 'autocomplete-header';
        streetsHeader.textContent = 'Выберите улицу в Астрахани:';
        streetsDropdown.appendChild(streetsHeader);

        // Variable to track current state
        let isAstrakhanSelected = false;
        let selectedStreet = '';

        // Add event listener for input field
        input.addEventListener('input', function() {
            const value = this.value.toLowerCase().trim();

            // Special handling for Astrakhan addresses
            if (isAstrakhanSelected) {
                handleAstrakhanInput(value, input, streetsDropdown, locationsDropdown);
                return;
            }

            // Regular location search
            locationsDropdown.innerHTML = '';
            streetsDropdown.style.display = 'none';

            if (value.length < 2) {
                dropdownContainer.style.display = 'none';
                return;
            }

            // Filter locations based on input
            const matches = allLocations.filter(location => 
                location.toLowerCase().includes(value)
            ).slice(0, 10); // Limit to 10 suggestions

            if (matches.length === 0) {
                dropdownContainer.style.display = 'none';
                return;
            }

            // Create dropdown items
            matches.forEach(match => {
                const item = document.createElement('div');
                item.className = 'autocomplete-item';
                item.textContent = match;

                item.addEventListener('click', function() {
                    if (match === 'Астрахань') {
                        isAstrakhanSelected = true;
                        input.value = 'Астрахань, ';
                        input.focus();

                        // Show streets dropdown
                        streetsDropdown.innerHTML = ''; // Clear existing content
                        streetsDropdown.appendChild(streetsHeader); // Add header back

                        // Add all streets
                        astrakhanStreets.forEach(street => {
                            const streetItem = document.createElement('div');
                            streetItem.className = 'autocomplete-item';
                            streetItem.textContent = street;

                            streetItem.addEventListener('click', function() {
                                selectedStreet = street;
                                input.value = `Астрахань, ${street}, `;
                                input.focus();
                                streetsDropdown.style.display = 'none';
                            });

                            streetsDropdown.appendChild(streetItem);
                        });

                        locationsDropdown.style.display = 'none';
                        streetsDropdown.style.display = 'block';
                    } else {
                        input.value = match;
                        isAstrakhanSelected = false;
                        dropdownContainer.style.display = 'none';
                    }
                });

                locationsDropdown.appendChild(item);
            });

            locationsDropdown.style.display = 'block';
            dropdownContainer.style.display = 'block';
        });

        // Handle Astrakhan-specific input
        function handleAstrakhanInput(value, input, streetsDropdown, locationsDropdown) {
            const fullValue = input.value.toLowerCase();

            if (fullValue.startsWith('астрахань, ')) {
                // If there's no comma after the city name, show street suggestions
                const parts = fullValue.split(',').map(p => p.trim());

                if (parts.length === 2 && parts[1].length > 0) {
                    // Show streets matching the input
                    streetsDropdown.innerHTML = ''; // Clear existing content
                    streetsDropdown.appendChild(streetsHeader); // Add header back

                    const streetMatches = astrakhanStreets.filter(street => 
                        street.toLowerCase().includes(parts[1])
                    );

                    if (streetMatches.length > 0) {
                        streetMatches.forEach(street => {
                            const streetItem = document.createElement('div');
                            streetItem.className = 'autocomplete-item';
                            streetItem.textContent = street;

                            streetItem.addEventListener('click', function() {
                                selectedStreet = street;
                                input.value = `Астрахань, ${street}, `;
                                input.focus();
                                streetsDropdown.style.display = 'none';
                            });

                            streetsDropdown.appendChild(streetItem);
                        });

                        locationsDropdown.style.display = 'none';
                        streetsDropdown.style.display = 'block';
                        dropdownContainer.style.display = 'block';
                    } else {
                        dropdownContainer.style.display = 'none';
                    }
                } else if (parts.length >= 3) {
                    // User is now entering building/apartment info
                    dropdownContainer.style.display = 'none';
                    selectedStreet = parts[1];
                } else {
                    // Show all streets
                    streetsDropdown.innerHTML = ''; // Clear existing content
                    streetsDropdown.appendChild(streetsHeader); // Add header back

                    astrakhanStreets.forEach(street => {
                        const streetItem = document.createElement('div');
                        streetItem.className = 'autocomplete-item';
                        streetItem.textContent = street;

                        streetItem.addEventListener('click', function() {
                            selectedStreet = street;
                            input.value = `Астрахань, ${street}, `;
                            input.focus();
                            streetsDropdown.style.display = 'none';
                        });

                        streetsDropdown.appendChild(streetItem);
                    });

                    locationsDropdown.style.display = 'none';
                    streetsDropdown.style.display = 'block';
                    dropdownContainer.style.display = 'block';
                }
            } else {
                // User deleted city name, reset back to normal search
                isAstrakhanSelected = false;
                streetsDropdown.style.display = 'none';
                handleNormalInput(value, input, locationsDropdown, dropdownContainer);
            }
        }

        // Handle regular location input
        function handleNormalInput(value, input, locationsDropdown, dropdownContainer) {
            locationsDropdown.innerHTML = '';

            if (value.length < 2) {
                dropdownContainer.style.display = 'none';
                return;
            }

            // Filter locations based on input
            const matches = allLocations.filter(location => 
                location.toLowerCase().includes(value)
            ).slice(0, 10); // Limit to 10 suggestions

            if (matches.length === 0) {
                dropdownContainer.style.display = 'none';
                return;
            }

            // Create dropdown items
            matches.forEach(match => {
                const item = document.createElement('div');
                item.className = 'autocomplete-item';
                item.textContent = match;

                item.addEventListener('click', function() {
                    if (match === 'Астрахань') {
                        isAstrakhanSelected = true;
                        input.value = 'Астрахань, ';
                        input.focus();
                    } else {
                        input.value = match;
                        dropdownContainer.style.display = 'none';
                    }
                });

                locationsDropdown.appendChild(item);
            });

            locationsDropdown.style.display = 'block';
            dropdownContainer.style.display = 'block';
        }

        // Hide dropdown when clicking outside
        document.addEventListener('click', function(e) {
            if (!wrapper.contains(e.target)) {
                dropdownContainer.style.display = 'none';
            }
        });
    });
}

// Add CSS styles for the autocomplete dropdown
function addAutocompleteStyles() {
    if (!document.getElementById('autocomplete-styles')) {
        const style = document.createElement('style');
        style.id = 'autocomplete-styles';
        style.textContent = `
            .autocomplete-wrapper {
                position: relative;
                width: 100%;
            }
            .autocomplete-dropdown {
                position: absolute;
                top: 100%;
                left: 0;
                right: 0;
                background-color: white;
                border: 1px solid #ddd;
                border-top: none;
                z-index: 1000;
                max-height: 250px;
                overflow-y: auto;
                display: none;
                border-radius: 0 0 4px 4px;
                box-shadow: 0 4px 8px rgba(0,0,0,0.1);
            }
            .autocomplete-item {
                padding: 10px 15px;
                cursor: pointer;
                border-bottom: 1px solid #f0f0f0;
            }
            .autocomplete-item:last-child {
                border-bottom: none;
            }
            .autocomplete-item:hover {
                background-color: #f5f5f5;
            }
            .autocomplete-header {
                padding: 8px 15px;
                font-weight: bold;
                background-color: #f5f5f5;
                border-bottom: 1px solid #e0e0e0;
            }
        `;
        document.head.appendChild(style);
    }
}

// Initialize autocomplete when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    addAutocompleteStyles();
    // Initialize for all location inputs with class .location-input
    initLocationAutocomplete('.location-input');

    // Also initialize for specific inputs that might not have the location-input class
    initLocationAutocomplete('#v-location');
    initLocationAutocomplete('#o-location');
    initLocationAutocomplete('#event-location');
});
