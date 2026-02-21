// Simple Video Background Switcher for 4CAST - Using Vimeo iframes
const VideoManager = {
    player: document.getElementById('vimeo-player'),
    
    videos: {
        sunny: 'https://player.vimeo.com/video/1166574085?background=1&autoplay=1&loop=1&muted=1&controls=0',
        cloudy: 'https://player.vimeo.com/video/1166574559?background=1&autoplay=1&loop=1&muted=1&controls=0',
        rainy: 'https://player.vimeo.com/video/1166571523?background=1&autoplay=1&loop=1&muted=1&controls=0'
    },
    
    update(weatherType) {
        if (!this.player) return;
        
        let type = 'sunny'; // default
        
        // Determine video type from weather
        if (weatherType) {
            const desc = weatherType.toLowerCase();
            if (desc.includes('rain') || desc.includes('thunder') || desc.includes('drizzle') || desc.includes('shower')) {
                type = 'rainy';
            } else if (desc.includes('cloud') || desc.includes('overcast') || desc.includes('mist') || desc.includes('fog')) {
                type = 'cloudy';
            }
        }
        
        // Change iframe source
        const currentSrc = this.player.src;
        const newSrc = this.videos[type];
        
        if (currentSrc !== newSrc) {
            this.player.src = newSrc;
            console.log(`Video changed to: ${type} based on forecast: ${weatherType}`);
        }
    }
};

// Main application controller
class WeatherWiseApp {
  constructor() {
    this.map = null;
    this.marker = null;
    this.currentLocation = null;
    this.isLoading = false;
    this.searchTimeout = null;
    this.chart = null;
    this.forecastChart = null;

    this.init();
  }

  // Enhanced PDF download method that includes hourly forecasts and graphs
  async downloadPDF() {
      const { jsPDF } = window.jspdf;
      
      // Get the results section
      const resultsSection = document.getElementById("results-section");
      if (!resultsSection || resultsSection.style.display === "none") {
          this.showAlert("No results to download. Please search for a location first.", "warning");
          return;
      }

      this.setLoading(true, "Generating PDF with graphs...");

      try {
          // Create PDF
          const pdf = new jsPDF({
              orientation: 'portrait',
              unit: 'mm',
              format: 'a4'
          });

          // Set up PDF styling
          const pageWidth = pdf.internal.pageSize.getWidth();
          const margin = 15;
          let yPos = 20;
          let pageNumber = 1;

          // Helper function to add new page if needed
          const checkPageSpace = (neededSpace = 30) => {
              if (yPos > 250) {
                  pdf.addPage();
                  pageNumber++;
                  yPos = 20;
                  
                  // Add page header
                  pdf.setFontSize(8);
                  pdf.setTextColor(150, 150, 150);
                  pdf.text(`4CAST Weather Report - Page ${pageNumber}`, margin, yPos - 5);
                  yPos += 5;
                  return true;
              }
              return false;
          };

          // Add title
          pdf.setFontSize(24);
          pdf.setTextColor(41, 128, 185);
          pdf.text('4CAST Weather Report', margin, yPos);
          yPos += 12;

          // Add generation timestamp
          const now = new Date();
          const timestamp = now.toLocaleString();
          pdf.setFontSize(8);
          pdf.setTextColor(150, 150, 150);
          pdf.text(`Generated: ${timestamp}`, margin, yPos);
          yPos += 8;

          // Add location and date/time
          pdf.setFontSize(14);
          pdf.setTextColor(0, 0, 0);
          const locationEl = document.getElementById("results-location");
          const datetimeEl = document.getElementById("results-datetime");
          
          if (locationEl) {
              pdf.text(locationEl.innerText || 'Location', margin, yPos);
              yPos += 7;
          }
          if (datetimeEl) {
              pdf.text(datetimeEl.innerText || 'Date/Time', margin, yPos);
              yPos += 10;
          }

          // Add line separator
          pdf.setDrawColor(200, 200, 200);
          pdf.line(margin, yPos, pageWidth - margin, yPos);
          yPos += 10;

          // SECTION 1: Selected Forecast
          const selectedForecast = document.getElementById("selected-time-forecast");
          if (selectedForecast && selectedForecast.innerHTML && !selectedForecast.innerHTML.includes('<!--')) {
              pdf.setFontSize(16);
              pdf.setTextColor(41, 128, 185);
              pdf.text('Selected Forecast', margin, yPos);
              yPos += 8;

              // Extract forecast data from the displayed card
              const tempElement = selectedForecast.querySelector('.display-3');
              const descElement = selectedForecast.querySelector('.h5.text-capitalize');
              const badges = selectedForecast.querySelectorAll('.badge');
              
              if (tempElement) {
                  pdf.setFontSize(20);
                  pdf.setTextColor(0, 0, 0);
                  pdf.text(tempElement.innerText, margin, yPos);
                  yPos += 8;
              }
              if (descElement) {
                  pdf.setFontSize(14);
                  pdf.setTextColor(100, 100, 100);
                  pdf.text(descElement.innerText, margin, yPos);
                  yPos += 8;
              }

              // Add weather parameters in a grid
              pdf.setFontSize(10);
              pdf.setTextColor(0, 0, 0);
              let badgeX = margin;
              const badgeSpacing = 45;
              
              badges.forEach((badge, index) => {
                  if (index < 4) {
                      pdf.text(badge.innerText, badgeX, yPos);
                      badgeX += badgeSpacing;
                  }
              });
              yPos += 6;
              
              // Add rain probability if exists
              const popBadge = selectedForecast.querySelector('.badge.bg-primary');
              if (popBadge) {
                  pdf.text(popBadge.innerText, margin, yPos);
                  yPos += 6;
              }
              yPos += 5;
          }

          checkPageSpace();

          // SECTION 2: Weather Probabilities
          const probabilityContainer = document.getElementById("probability-results");
          if (probabilityContainer && probabilityContainer.children.length > 0) {
              pdf.setFontSize(16);
              pdf.setTextColor(41, 128, 185);
              pdf.text('Weather Probabilities', margin, yPos);
              yPos += 8;

              pdf.setFontSize(10);
              const cards = probabilityContainer.querySelectorAll('.card');
              
              // Create a 2-column layout for probabilities
              let col1X = margin;
              let col2X = margin + 90;
              let probY = yPos;
              
              cards.forEach((card, index) => {
                  const title = card.querySelector('.card-title')?.innerText || '';
                  const value = card.querySelector('.probability-value')?.innerText || '';
                  const desc = card.querySelector('.card-text small')?.innerText || '';
                  
                  const x = index % 2 === 0 ? col1X : col2X;
                  const y = probY + (Math.floor(index / 2) * 15);
                  
                  pdf.setFontSize(11);
                  pdf.setTextColor(0, 0, 0);
                  pdf.text(`${title}: ${value}`, x, y);
                  pdf.setFontSize(8);
                  pdf.setTextColor(100, 100, 100);
                  pdf.text(desc, x + 2, y + 4);
              });
              
              yPos += (Math.ceil(cards.length / 2) * 15) + 10;
          }

          checkPageSpace();

          // SECTION 3: Activity Recommendation
          const activityEl = document.getElementById("activity-recommendation");
          if (activityEl && activityEl.innerHTML && !activityEl.innerText.includes('Select an activity')) {
              pdf.setFontSize(16);
              pdf.setTextColor(41, 128, 185);
              pdf.text('Activity Recommendation', margin, yPos);
              yPos += 8;

              pdf.setFontSize(14);
              pdf.setTextColor(0, 0, 0);
              const recommendation = activityEl.querySelector('.fw-bold')?.innerText || activityEl.innerText;
              
              // Split long recommendation into multiple lines
              const splitText = pdf.splitTextToSize(recommendation, pageWidth - (margin * 2));
              pdf.text(splitText, margin, yPos);
              yPos += (splitText.length * 6) + 10;
          }

          checkPageSpace(40);

          // SECTION 4: Weather Trends Graph (CAPTURE AS IMAGE)
          const graphContainer = document.getElementById("forecast-graph-container");
          if (graphContainer && graphContainer.innerHTML && !graphContainer.innerHTML.includes('<!--')) {
              pdf.setFontSize(16);
              pdf.setTextColor(41, 128, 185);
              pdf.text('Weather Trends Graph', margin, yPos);
              yPos += 8;

              // Find the canvas element
              const canvas = document.getElementById('forecastChart');
              if (canvas) {
                  try {
                      // Capture canvas as image
                      const canvasData = canvas.toDataURL('image/png');
                      
                      // Calculate dimensions to fit in PDF
                      const imgWidth = 180; // mm
                      const imgHeight = (canvas.height * imgWidth) / canvas.width;
                      
                      // Check if image will fit on current page
                      if (yPos + imgHeight > 280) {
                          pdf.addPage();
                          pageNumber++;
                          yPos = 20;
                      }
                      
                      // Add the image to PDF
                      pdf.addImage(canvasData, 'PNG', margin, yPos, imgWidth, imgHeight);
                      yPos += imgHeight + 10;
                      
                  } catch (e) {
                      console.error("Failed to capture graph:", e);
                      pdf.setFontSize(10);
                      pdf.setTextColor(100, 100, 100);
                      pdf.text('(Graph image could not be captured)', margin, yPos);
                      yPos += 6;
                  }
              } else {
                  pdf.setFontSize(10);
                  pdf.setTextColor(100, 100, 100);
                  pdf.text('(Graph not available)', margin, yPos);
                  yPos += 6;
              }
          }

          checkPageSpace();

          // SECTION 5: Hourly Forecast (All available times)
          const allForecastsContainer = document.getElementById("all-forecasts-container");
          if (allForecastsContainer && allForecastsContainer.innerHTML && !allForecastsContainer.innerHTML.includes('<!--')) {
              pdf.setFontSize(16);
              pdf.setTextColor(41, 128, 185);
              pdf.text('Hourly Forecast (3-hour intervals)', margin, yPos);
              yPos += 8;

              // Get all forecast cards
              const forecastCards = allForecastsContainer.querySelectorAll('.forecast-card');
              if (forecastCards.length > 0) {
                  // Create a table for hourly forecasts
                  let tableY = yPos;
                  const colWidths = [25, 20, 25, 20, 25]; // Time, Temp, Humidity, Wind, Rain
                  
                  // Table header
                  pdf.setFontSize(9);
                  pdf.setTextColor(255, 255, 255);
                  pdf.setFillColor(41, 128, 185);
                  pdf.rect(margin, tableY - 4, pageWidth - (margin * 2), 6, 'F');
                  pdf.text('Time', margin + 2, tableY);
                  pdf.text('Temp', margin + colWidths[0] + 2, tableY);
                  pdf.text('Humidity', margin + colWidths[0] + colWidths[1] + 2, tableY);
                  pdf.text('Wind', margin + colWidths[0] + colWidths[1] + colWidths[2] + 2, tableY);
                  pdf.text('Rain', margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + 2, tableY);
                  tableY += 6;

                  // Table rows
                  pdf.setTextColor(0, 0, 0);
                  pdf.setFontSize(8);
                  
                  forecastCards.forEach((card, index) => {
                      if (index % 15 === 0 && index > 0) {
                          // New page for every 15 rows
                          pdf.addPage();
                          pageNumber++;
                          tableY = 25;
                          
                          // Redraw header on new page
                          pdf.setFillColor(41, 128, 185);
                          pdf.rect(margin, tableY - 4, pageWidth - (margin * 2), 6, 'F');
                          pdf.setTextColor(255, 255, 255);
                          pdf.text('Time', margin + 2, tableY);
                          pdf.text('Temp', margin + colWidths[0] + 2, tableY);
                          pdf.text('Humidity', margin + colWidths[0] + colWidths[1] + 2, tableY);
                          pdf.text('Wind', margin + colWidths[0] + colWidths[1] + colWidths[2] + 2, tableY);
                          pdf.text('Rain', margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + 2, tableY);
                          tableY += 6;
                          pdf.setTextColor(0, 0, 0);
                      }
                      
                      const time = card.querySelector('.fw-bold.fs-6')?.innerText || '';
                      const temp = card.querySelector('.fw-bold.fs-5')?.innerText || '';
                      
                      // Get humidity - look for the element with droplet icon
                      let humidity = '';
                      const humidityElement = Array.from(card.querySelectorAll('.small')).find(el => 
                          el.innerHTML.includes('droplet') || el.innerText.includes('%')
                      );
                      humidity = humidityElement?.innerText.replace('💧', '').trim() || '';
                      
                      // Get wind speed
                      let wind = '';
                      const windElement = Array.from(card.querySelectorAll('.small')).find(el => 
                          el.innerHTML.includes('wind') || el.innerText.includes('m/s')
                      );
                      wind = windElement?.innerText.replace('💨', '').trim() || '';
                      
                      // Get rain
                      let rain = '0mm';
                      const rainElement = card.querySelector('.small.text-primary');
                      if (rainElement) {
                          rain = rainElement.innerText.replace('🌧️', '').trim();
                      }
                      
                      pdf.text(time.substring(0, 8), margin + 2, tableY);
                      pdf.text(temp, margin + colWidths[0] + 2, tableY);
                      pdf.text(humidity, margin + colWidths[0] + colWidths[1] + 2, tableY);
                      pdf.text(wind, margin + colWidths[0] + colWidths[1] + colWidths[2] + 2, tableY);
                      pdf.text(rain, margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + 2, tableY);
                      
                      tableY += 5;
                  });
                  
                  yPos = tableY + 10;
              }
          }

          checkPageSpace();

          // SECTION 6: Historical Trends (if available)
          const historicalContainer = document.getElementById("historical-trends-container");
          if (historicalContainer && historicalContainer.innerHTML && !historicalContainer.innerHTML.includes('<!--')) {
              pdf.setFontSize(16);
              pdf.setTextColor(41, 128, 185);
              pdf.text('Historical Climate Trends', margin, yPos);
              yPos += 8;

              // Extract historical data summary
              const trendCards = historicalContainer.querySelectorAll('.trend-card, .col-md-4 .text-center');
              if (trendCards.length > 0) {
                  trendCards.forEach(card => {
                      const title = card.querySelector('h6')?.innerText || '';
                      const items = card.querySelectorAll('.d-flex');
                      
                      if (title) {
                          pdf.setFontSize(12);
                          pdf.setTextColor(0, 0, 0);
                          pdf.text(title, margin, yPos);
                          yPos += 5;
                      }
                      
                      pdf.setFontSize(9);
                      if (items.length > 0) {
                          items.forEach(item => {
                              const text = item.innerText || '';
                              pdf.text(`• ${text}`, margin + 5, yPos);
                              yPos += 4;
                          });
                      } else {
                          // Handle summary cards
                          const smallText = card.querySelector('small')?.innerText || '';
                          const valueText = card.querySelector('.fw-bold')?.innerText || '';
                          if (smallText && valueText) {
                              pdf.text(`• ${smallText}: ${valueText}`, margin + 5, yPos);
                              yPos += 4;
                          }
                      }
                      yPos += 3;
                  });
              }
          }

          // Add data source info at the bottom of last page
          const dataSource = document.getElementById("data-source");
          if (dataSource) {
              pdf.setFontSize(8);
              pdf.setTextColor(150, 150, 150);
              const sourceText = dataSource.innerText || '';
              const splitSource = pdf.splitTextToSize(sourceText, pageWidth - (margin * 2));
              pdf.text(splitSource, margin, 280 - (splitSource.length * 3));
          }

          // Add footer with page numbers
          const totalPages = pdf.internal.getNumberOfPages();
          for (let i = 1; i <= totalPages; i++) {
              pdf.setPage(i);
              pdf.setFontSize(8);
              pdf.setTextColor(150, 150, 150);
              pdf.text(`Page ${i} of ${totalPages}`, pageWidth - margin - 15, 290);
              pdf.text('4CAST - Weather Intelligence', margin, 290);
          }

          // Save the PDF
          const filename = `4CAST-Weather-Report-${now.toISOString().slice(0, 10)}.pdf`;
          pdf.save(filename);

          this.showAlert("PDF downloaded successfully with graph!", "success");

      } catch (error) {
          console.error("PDF generation error:", error);
          this.showAlert("Failed to generate PDF. Please try again.", "error");
      } finally {
          this.setLoading(false);
      }
  }

  // Add this method to the WeatherWiseApp class in app.js
  showForecastGraph(forecasts) {
    const container = document.getElementById("forecast-graph-container");
    if (!container || !forecasts || forecasts.length === 0) return;
    
    // Destroy existing chart if it exists
    if (this.forecastChart) {
      this.forecastChart.destroy();
    }
    
    container.innerHTML = `
      <h5 class="mb-3"><i class="bi bi-graph-up"></i> 24-Hour Weather Trends</h5>
      <div style="background: rgba(255,255,255,0.05); border-radius: 10px; padding: 20px;">
        <canvas id="forecastChart" style="width:100%; height:300px;"></canvas>
      </div>
    `;
    
    setTimeout(() => {
      const ctx = document.getElementById('forecastChart').getContext('2d');
      
      const labels = forecasts.map(f => f.time);
      const temperatures = forecasts.map(f => f.temp);
      const humidities = forecasts.map(f => f.humidity);
      const windSpeeds = forecasts.map(f => f.windSpeed);
      const rainProb = forecasts.map(f => f.pop);
      
      this.forecastChart = new Chart(ctx, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'Temperature (°C)',
              data: temperatures,
              borderColor: 'rgb(255, 99, 132)',
              backgroundColor: 'rgba(255, 99, 132, 0.1)',
              yAxisID: 'y',
              tension: 0.1,
              fill: true,
            },
            {
              label: 'Humidity (%)',
              data: humidities,
              borderColor: 'rgb(54, 162, 235)',
              backgroundColor: 'rgba(54, 162, 235, 0.1)',
              yAxisID: 'y1',
              tension: 0.1,
              fill: true,
            },
            {
              label: 'Wind Speed (m/s)',
              data: windSpeeds,
              borderColor: 'rgb(75, 192, 192)',
              backgroundColor: 'rgba(75, 192, 192, 0.1)',
              yAxisID: 'y2',
              tension: 0.1,
              fill: true,
            },
            {
              label: 'Rain Probability (%)',
              data: rainProb,
              borderColor: 'rgb(153, 102, 255)',
              backgroundColor: 'rgba(153, 102, 255, 0.1)',
              yAxisID: 'y3',
              tension: 0.1,
              fill: true,
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            mode: 'index',
            intersect: false,
          },
          stacked: false,
          plugins: {
            title: {
              display: true,
              text: '24-Hour Weather Forecast',
              color: 'white',
            },
            legend: {
              labels: { color: 'white' }
            },
            tooltip: {
              mode: 'index',
              intersect: false,
              backgroundColor: 'rgba(0,0,0,0.8)',
              titleColor: 'white',
              bodyColor: 'rgba(255,255,255,0.8)',
            }
          },
          scales: {
            x: { 
              ticks: { color: 'rgba(255,255,255,0.7)' },
              grid: { color: 'rgba(255,255,255,0.1)' }
            },
            y: {
              type: 'linear',
              display: true,
              position: 'left',
              title: {
                display: true,
                text: 'Temperature (°C)',
                color: 'rgb(255, 99, 132)',
              },
              ticks: { color: 'rgb(255, 99, 132)' },
              grid: { color: 'rgba(255,255,255,0.1)' }
            },
            y1: {
              type: 'linear',
              display: true,
              position: 'right',
              title: {
                display: true,
                text: 'Humidity (%)',
                color: 'rgb(54, 162, 235)',
              },
              ticks: { color: 'rgb(54, 162, 235)' },
              grid: { drawOnChartArea: false },
            },
            y2: {
              type: 'linear',
              display: true,
              position: 'left',
              title: {
                display: true,
                text: 'Wind (m/s)',
                color: 'rgb(75, 192, 192)',
              },
              ticks: { color: 'rgb(75, 192, 192)' },
              grid: { drawOnChartArea: false },
            },
            y3: {
              type: 'linear',
              display: true,
              position: 'right',
              title: {
                display: true,
                text: 'Rain Prob (%)',
                color: 'rgb(153, 102, 255)',
              },
              ticks: { color: 'rgb(153, 102, 255)' },
              grid: { drawOnChartArea: false },
            }
          }
        }
      });
    }, 100);
  }

  init() {
    this.createRealisticNightEarth();
    this.createStars();
    this.initializeMap();
    this.setupEventListeners();
    this.setDefaultDateTime();
    this.setDefaultLocation();
  }

  async setDefaultLocation() {
    try {
      const defaultLocation = "Valencia, Bukidnon, Philippines";
      const geocoded = await geocodingService.geocodeLocation(defaultLocation);
      this.currentLocation = geocoded;
      
      document.getElementById("location-input").value = geocoded.name;
      this.map.setView([geocoded.lat, geocoded.lon], 12);
      this.marker.setLatLng([geocoded.lat, geocoded.lon]);
      
      const currentWeather = await weatherService.getCurrentWeather(
        geocoded.lat,
        geocoded.lon
      );
      this.updateCurrentConditions(currentWeather);
    } catch (error) {
      console.error("Could not load default location:", error);
    }
  }

  createRealisticNightEarth() {
    const earthContainer = document.querySelector(".earth-container");
    if (!earthContainer) return;

    earthContainer.innerHTML = "";

    const earth = document.createElement("div");
    earth.className = "earth";

    const earthBase = document.createElement("div");
    earthBase.className = "earth-base";

    const earthLights = document.createElement("div");
    earthLights.className = "earth-lights";

    const earthClouds = document.createElement("div");
    earthClouds.className = "earth-clouds";

    const earthAtmosphere = document.createElement("div");
    earthAtmosphere.className = "earth-atmosphere";

    const earthHighlight = document.createElement("div");
    earthHighlight.className = "earth-highlight";

    earth.appendChild(earthBase);
    earth.appendChild(earthLights);
    earth.appendChild(earthClouds);
    earth.appendChild(earthAtmosphere);
    earth.appendChild(earthHighlight);
    earthContainer.appendChild(earth);
  }

  createStars() {
    const starsContainer = document.getElementById("stars-container");
    if (!starsContainer) return;

    const starCount = 400;
    starsContainer.innerHTML = "";

    for (let i = 0; i < starCount; i++) {
      const star = document.createElement("div");
      star.classList.add("star");

      const x = Math.random() * 100;
      const y = Math.random() * 100;
      const size = Math.random() * 2 + 0.5;
      const brightness = Math.random() * 0.8 + 0.2;
      const duration = Math.random() * 4 + 2;
      const delay = Math.random() * 5;

      star.style.left = `${x}%`;
      star.style.top = `${y}%`;
      star.style.width = `${size}px`;
      star.style.height = `${size}px`;
      star.style.opacity = brightness;
      star.style.animation = `twinkle ${duration}s infinite ease-in-out ${delay}s`;

      starsContainer.appendChild(star);
    }
  }

  initializeMap() {
    this.map = L.map("map").setView(
      CONFIG.map.defaultCenter,
      CONFIG.map.defaultZoom
    );

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: CONFIG.map.maxZoom,
      minZoom: CONFIG.map.minZoom,
    }).addTo(this.map);

    this.marker = L.marker(CONFIG.map.defaultCenter, {
      draggable: true,
    }).addTo(this.map);

    this.marker.on("dragend", async (e) => {
      const latlng = this.marker.getLatLng();
      await this.updateLocationFromCoordinates(latlng.lat, latlng.lng);
    });

    this.map.on("click", async (e) => {
      this.marker.setLatLng(e.latlng);
      await this.updateLocationFromCoordinates(e.latlng.lat, e.latlng.lng);
    });
  }

  setupEventListeners() {
    document
      .getElementById("weather-query-form")
      .addEventListener("submit", (e) => this.handleFormSubmit(e));

    document
      .getElementById("current-location-btn")
      .addEventListener("click", () => this.useCurrentLocation());

    document
      .getElementById("location-input")
      .addEventListener("input", (e) => this.handleLocationInput(e));
  }

  setDefaultDateTime() {
    const dateInput = document.getElementById("date-input");
    if (!dateInput) return;
    
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    dateInput.value = `${yyyy}-${mm}-${dd}`;
    
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + 5);
    const maxYyyy = maxDate.getFullYear();
    const maxMm = String(maxDate.getMonth() + 1).padStart(2, '0');
    const maxDd = String(maxDate.getDate()).padStart(2, '0');
    dateInput.max = `${maxYyyy}-${maxMm}-${maxDd}`;
    
    const minDate = new Date();
    minDate.setFullYear(minDate.getFullYear() - 50);
    const minYyyy = minDate.getFullYear();
    const minMm = String(minDate.getMonth() + 1).padStart(2, '0');
    const minDd = String(minDate.getDate()).padStart(2, '0');
    dateInput.min = `${minYyyy}-${minMm}-${minDd}`;
    
    const helpText = document.getElementById('date-help');
    if (helpText) {
      helpText.innerHTML = '📅 Future: 5-day forecast • Past: NASA 30-year historical data';
    }
  }

  handleLocationInput(e) {
    const location = e.target.value.trim();
    
    if (location.length < 3) return;
    
    if (this.searchTimeout) {
      clearTimeout(this.searchTimeout);
    }
    
    this.searchTimeout = setTimeout(async () => {
      try {
        const geocoded = await geocodingService.geocodeLocation(location);
        if (geocoded) {
          this.map.setView([geocoded.lat, geocoded.lon], 12);
          this.marker.setLatLng([geocoded.lat, geocoded.lon]);
          this.currentLocation = geocoded;
          
          const currentWeather = await weatherService.getCurrentWeather(
            geocoded.lat,
            geocoded.lon
          );
          this.updateCurrentConditions(currentWeather);
        }
      } catch (error) {
        console.log("Location not found yet");
      }
    }, 500);
  }

  async handleFormSubmit(e) {
    e.preventDefault();

    if (this.isLoading) return;

    const locationInput = document.getElementById("location-input").value;
    const dateInput = document.getElementById("date-input").value;
    const timeInput = document.getElementById("time-input").value;

    if (!locationInput || !dateInput || !timeInput) {
      this.showAlert("Please enter location, date, and time", "warning");
      return;
    }

    await this.getWeatherData(locationInput, dateInput, timeInput);
  }

  async getWeatherData(location, date, hour) {
    this.setLoading(true, "Fetching weather data...");

    try {
      const geocoded = await geocodingService.geocodeLocation(location);
      this.currentLocation = geocoded;

      this.map.setView([geocoded.lat, geocoded.lon], 12);
      this.marker.setLatLng([geocoded.lat, geocoded.lon]);

      const currentWeather = await weatherService.getCurrentWeather(
        geocoded.lat,
        geocoded.lon
      );
      this.updateCurrentConditions(currentWeather);

      const selectedDate = new Date(date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const diffTime = selectedDate - today;
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      let weatherData;
      let allForecasts;
      let dataSource = "";
      
      if (diffDays >= 0 && diffDays <= 5) {
        // FUTURE DATE - Use OpenWeatherMap forecast
        this.setLoading(true, `Getting hourly forecast for ${date}...`);
        
        allForecasts = await weatherService.getHourlyForecast(
          geocoded.lat,
          geocoded.lon,
          date
        );
        
        if (allForecasts.error) {
          this.showAlert(allForecasts.message, "warning");
          document.getElementById("results-section").style.display = "none";
          return;
        }
        
        weatherData = await weatherService.getForecastByHour(
          geocoded.lat,
          geocoded.lon,
          date,
          hour
        );
        
        dataSource = "OpenWeatherMap Forecast";
      } else {
        // PAST DATE - Use NASA historical data
        this.setLoading(true, "Fetching 30-year NASA historical data...");
        
        weatherData = await weatherService.getNASAHistoricalData(
          geocoded.lat,
          geocoded.lon,
          date
        );
        
        allForecasts = null;
        dataSource = "NASA POWER (30-year historical)";
      }

      if (weatherData.error) {
        this.showAlert(weatherData.message, "warning");
        document.getElementById("results-section").style.display = "none";
      } else {
        this.displayResults(
          geocoded.name, 
          date, 
          hour,
          weatherData, 
          allForecasts,
          currentWeather,
          dataSource
        );
        
        const dataType = diffDays >= 0 && diffDays <= 5 ? 'forecast' : 'NASA historical';
        this.showAlert(`✓ Showing ${dataType} for ${new Date(date).toLocaleDateString()}`, "success");
      }
    } catch (error) {
      console.error("Error fetching weather data:", error);
      this.showAlert(error.message || "Failed to fetch weather data", "error");
    } finally {
      this.setLoading(false);
    }
  }

  async useCurrentLocation() {
    if (this.isLoading) {
      this.showAlert("Already fetching location...", "info");
      return;
    }

    this.setLoading(true, "Finding your location...");

    try {
      const location = await geocodingService.getCurrentLocation();
      this.currentLocation = location;

      document.getElementById("location-input").value = location.name;
      this.map.setView([location.lat, location.lon], 12);
      this.marker.setLatLng([location.lat, location.lon]);

      const currentWeather = await weatherService.getCurrentWeather(
        location.lat,
        location.lon
      );
      this.updateCurrentConditions(currentWeather);
      
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      document.getElementById("date-input").value = `${yyyy}-${mm}-${dd}`;
      
      this.showAlert(`✓ Location found: ${location.name}`, "success");
      
    } catch (error) {
      console.error("Location error:", error);
      this.showAlert(error.message || "Could not find your location", "error");
    } finally {
      this.setLoading(false);
    }
  }

  async updateLocationFromCoordinates(lat, lon) {
    try {
      const locationName = await geocodingService.reverseGeocode(lat, lon);
      document.getElementById("location-input").value = locationName;
      this.currentLocation = { lat, lon, name: locationName };
      
      const currentWeather = await weatherService.getCurrentWeather(lat, lon);
      this.updateCurrentConditions(currentWeather);
    } catch (error) {
      console.error("Error reverse geocoding:", error);
    }
  }

  updateCurrentConditions(weather) {
    const container = document.getElementById("current-conditions");
    if (!container) return;

    if (!weather || weather.error) {
      container.innerHTML = `
        <div class="text-center text-muted py-3">
          <i class="bi bi-cloud-off" style="font-size: 2rem;"></i>
          <p class="mt-2 mb-0">Weather data unavailable</p>
        </div>
      `;
      return;
    }

    const iconUrl = `https://openweathermap.org/img/wn/${weather.icon}@2x.png`;
    const dataSource = weather.isFallback ? '⚠️ Using approximate data' : '✅ Live data';

    container.innerHTML = `
      <div class="current-conditions-card">
        <div class="weather-condition-icon">
          <img src="${iconUrl}" alt="${weather.description}" style="width: 70px; height: 70px;">
        </div>
        <div class="temperature-display">${weather.temperature}°C</div>
        <div class="condition-description">${weather.description}</div>
        <div class="data-source-badge ${weather.isFallback ? 'fallback' : 'live'}">
          ${dataSource}
        </div>
        <div class="additional-info">
          <div class="condition-item">
            <span><i class="bi bi-thermometer"></i> Feels like:</span>
            <span>${weather.feelsLike}°C</span>
          </div>
          <div class="condition-item">
            <span><i class="bi bi-droplet"></i> Humidity:</span>
            <span>${weather.humidity}%</span>
          </div>
          <div class="condition-item">
            <span><i class="bi bi-wind"></i> Wind:</span>
            <span>${weather.windSpeed} m/s</span>
          </div>
          <div class="condition-item">
            <span><i class="bi bi-speedometer2"></i> Pressure:</span>
            <span>${weather.pressure} hPa</span>
          </div>
        </div>
      </div>
    `;
  }

  displayResults(location, date, hour, weatherData, allForecasts, currentWeather, dataSource = "OpenWeatherMap") {
    const resultsSection = document.getElementById("results-section");
    if (!resultsSection) return;
    
    const selectedDate = new Date(date);
    const formattedDate = selectedDate.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const hourNum = parseInt(hour);
    const period = hourNum < 12 ? 'AM' : 'PM';
    const displayHour = hourNum % 12 || 12;
    const formattedTime = `${displayHour}:00 ${period}`;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isFuture = selectedDate > today;

    const locationEl = document.getElementById("results-location");
    const datetimeEl = document.getElementById("results-datetime");
    const dataSourceEl = document.getElementById("data-source");
    
    if (locationEl) {
      locationEl.innerHTML = `<i class="bi bi-geo-alt-fill"></i> ${location}`;
    }
    if (datetimeEl) {
      datetimeEl.innerHTML = `<i class="bi bi-calendar-event"></i> ${formattedDate} at <strong>${formattedTime}</strong>`;
    }

    if (dataSourceEl) {
      const sourceIcon = dataSource.includes('NASA') ? '🛰️' : '☁️';
      const sourceColor = dataSource.includes('NASA') ? 'primary' : 'info';
      
      dataSourceEl.innerHTML = `
        <div class="alert alert-${sourceColor} mt-2">
          ${sourceIcon} <strong>${dataSource}</strong> • 
          ${isFuture ? 'Hourly forecast' : '30-year historical analysis'}
          ${!isFuture && weatherData.totalYears ? `<br><small>Based on ${weatherData.totalYears} years of NASA Earth observations</small>` : ''}
        </div>
      `;
      dataSourceEl.style.display = "block";
    }

    // Clear previous chart if it exists
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }

    // Show selected time forecast (only for future dates)
    if (isFuture && weatherData && !weatherData.yearlyData) {
      this.showSelectedTimeForecast(weatherData, formattedTime);
      
      // 👇 UPDATE VIDEO BASED ON FORECAST DATA 👇
      VideoManager.update(weatherData?.description || 'sunny');
    }

    // Update probabilities
    if (weatherData.probabilities) {
      console.log("Updating UI with probabilities:", weatherData.probabilities);
      this.updateProbabilityResults(weatherData.probabilities);
      this.updateRiskLevel(weatherData.probabilities);
      this.updateActivityRecommendation(weatherData.probabilities, currentWeather);
    } else if (weatherData["very-hot"] !== undefined) {
      console.log("Updating UI with direct probabilities:", weatherData);
      this.updateProbabilityResults(weatherData);
      this.updateRiskLevel(weatherData);
      this.updateActivityRecommendation(weatherData, currentWeather);
    }

    // Show historical chart for past dates
    if (!isFuture && weatherData.yearlyData) {
      this.showHistoricalChart(weatherData.yearlyData, location);
    }

    // Show all forecasts if available (future dates)
    if (isFuture && allForecasts && allForecasts.allForecasts) {
      this.showAllForecasts(allForecasts, hour);
      this.showForecastGraph(allForecasts.allForecasts); 
    }

    resultsSection.style.display = "block";
    resultsSection.classList.add("fade-in-up");

    setTimeout(() => {
      resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  }

  showSelectedTimeForecast(weatherData, formattedTime) {
    const container = document.getElementById("selected-time-forecast");
    if (!container || !weatherData) return;

    const popText = weatherData.pop ? `<span class="badge bg-primary"><i class="bi bi-umbrella"></i> ${weatherData.pop}% chance of rain</span>` : '';
    
    container.innerHTML = `
      <div class="card bg-primary bg-opacity-10 border-primary mb-4">
        <div class="card-body">
          <h5 class="card-title">
            <i class="bi bi-clock"></i> Forecast for ${formattedTime}
          </h5>
          <div class="row align-items-center">
            <div class="col-auto">
              <img src="https://openweathermap.org/img/wn/${weatherData.icon}@4x.png" 
                   alt="${weatherData.description}" style="width: 100px; height: 100px;">
            </div>
            <div class="col">
              <div class="display-3 mb-2">${weatherData.temp}°C</div>
              <div class="h5 text-capitalize mb-3">${weatherData.description}</div>
              <div class="d-flex flex-wrap gap-2">
                <span class="badge bg-info fs-6"><i class="bi bi-droplet"></i> ${weatherData.humidity}% Humidity</span>
                <span class="badge bg-success fs-6"><i class="bi bi-wind"></i> ${weatherData.windSpeed} m/s Wind</span>
                <span class="badge bg-warning fs-6"><i class="bi bi-cloud-rain"></i> ${weatherData.rain} mm Rain</span>
                <span class="badge bg-secondary fs-6"><i class="bi bi-speedometer2"></i> ${weatherData.pressure} hPa</span>
                ${popText}
              </div>
              <div class="mt-2 text-muted">
                <small><i class="bi bi-thermometer-half"></i> Feels like ${weatherData.feelsLike}°C</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  showAllForecasts(forecastData, selectedHour) {
    const container = document.getElementById("all-forecasts-container");
    if (!container || !forecastData.allForecasts) return;

    const morning = forecastData.morning || [];
    const afternoon = forecastData.afternoon || [];
    const evening = forecastData.evening || [];

    let html = `
      <h5 class="mb-3"><i class="bi bi-clock-history"></i> All Hourly Forecasts</h5>
      
      <ul class="nav nav-tabs mb-3" id="forecastTabs" role="tablist">
        <li class="nav-item" role="presentation">
          <button class="nav-link active" id="all-tab" data-bs-toggle="tab" data-bs-target="#all" type="button" role="tab">
            <i class="bi bi-calendar3"></i> All (${forecastData.allForecasts.length})
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button class="nav-link" id="morning-tab" data-bs-toggle="tab" data-bs-target="#morning" type="button" role="tab">
            <i class="bi bi-sun"></i> Morning (${morning.length})
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button class="nav-link" id="afternoon-tab" data-bs-toggle="tab" data-bs-target="#afternoon" type="button" role="tab">
            <i class="bi bi-brightness-high"></i> Afternoon (${afternoon.length})
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button class="nav-link" id="evening-tab" data-bs-toggle="tab" data-bs-target="#evening" type="button" role="tab">
            <i class="bi bi-moon-stars"></i> Evening (${evening.length})
          </button>
        </li>
      </ul>
      
      <div class="tab-content" id="forecastTabsContent">
        <div class="tab-pane fade show active" id="all" role="tabpanel">
          <div class="hourly-scroll d-flex overflow-auto pb-3" style="gap: 12px;">
    `;

    forecastData.allForecasts.forEach(forecast => {
      html += this.createForecastCard(forecast, forecast.hour === selectedHour);
    });

    html += `</div></div>`;

    // Morning Tab
    html += `
      <div class="tab-pane fade" id="morning" role="tabpanel">
        <div class="hourly-scroll d-flex overflow-auto pb-3" style="gap: 12px;">
    `;
    if (morning.length > 0) {
      morning.forEach(forecast => {
        html += this.createForecastCard(forecast, forecast.hour === selectedHour);
      });
    } else {
      html += `<div class="text-center text-muted w-100 py-4">No morning forecasts</div>`;
    }
    html += `</div></div>`;

    // Afternoon Tab
    html += `
      <div class="tab-pane fade" id="afternoon" role="tabpanel">
        <div class="hourly-scroll d-flex overflow-auto pb-3" style="gap: 12px;">
    `;
    if (afternoon.length > 0) {
      afternoon.forEach(forecast => {
        html += this.createForecastCard(forecast, forecast.hour === selectedHour);
      });
    } else {
      html += `<div class="text-center text-muted w-100 py-4">No afternoon forecasts</div>`;
    }
    html += `</div></div>`;

    // Evening Tab
    html += `
      <div class="tab-pane fade" id="evening" role="tabpanel">
        <div class="hourly-scroll d-flex overflow-auto pb-3" style="gap: 12px;">
    `;
    if (evening.length > 0) {
      evening.forEach(forecast => {
        html += this.createForecastCard(forecast, forecast.hour === selectedHour);
      });
    } else {
      html += `<div class="text-center text-muted w-100 py-4">No evening forecasts</div>`;
    }
    html += `</div></div>`;
    html += `</div>`;

    container.innerHTML = html;

    // Add click handlers
    setTimeout(() => {
      document.querySelectorAll('.forecast-card').forEach(card => {
        card.addEventListener('click', (e) => {
          const hour = card.dataset.hour;
          if (hour) {
            document.getElementById('time-input').value = hour.padStart(2, '0');
            document.getElementById('weather-query-form').dispatchEvent(new Event('submit'));
          }
        });
      });
    }, 100);
  }

  createForecastCard(forecast, isSelected) {
    const hourNum = parseInt(forecast.hour);
    const period = hourNum < 12 ? 'AM' : 'PM';
    const displayHour = hourNum % 12 || 12;
    const timeStr = `${displayHour}:00 ${period}`;
    
    const selectedClass = isSelected ? 'border-primary border-2 selected-forecast' : '';
    const popText = forecast.pop ? `<div class="small text-primary"><i class="bi bi-umbrella"></i> ${forecast.pop}%</div>` : '';
    const interpolatedBadge = forecast.isInterpolated ? '<span class="badge bg-secondary ms-1">est</span>' : '';
    
    return `
      <div class="hourly-card text-center p-2 ${selectedClass} forecast-card" 
           style="min-width: 110px; cursor: pointer;" 
           data-hour="${forecast.hour}">
        <div class="fw-bold fs-6">${timeStr} ${interpolatedBadge}</div>
        <img src="https://openweathermap.org/img/wn/${forecast.icon}.png" 
             style="width: 50px; height: 50px;" 
             alt="${forecast.description}">
        <div class="fw-bold fs-5">${forecast.temp}°C</div>
        <div class="small text-capitalize">${forecast.description}</div>
        <div class="small text-muted"><i class="bi bi-droplet"></i> ${forecast.humidity}%</div>
        <div class="small"><i class="bi bi-wind"></i> ${forecast.windSpeed} m/s</div>
        ${forecast.rain > 0 ? `<div class="small text-primary"><i class="bi bi-cloud-rain"></i> ${forecast.rain}mm</div>` : ''}
        ${popText}
      </div>
    `;
  }

  showHistoricalChart(yearlyData, location) {
    const container = document.getElementById("historical-trends-container");
    if (!container || !yearlyData) return;
    
    container.innerHTML = `
      <h5 class="mb-3"><i class="bi bi-graph-up"></i> 30-Year Temperature Trend - NASA POWER Data</h5>
      <div style="background: rgba(255,255,255,0.05); border-radius: 10px; padding: 20px;">
        <canvas id="historicalChart" style="width:100%; max-height:300px;"></canvas>
      </div>
      <div class="row mt-3 g-2">
        <div class="col-md-4">
          <div class="text-center p-2" style="background: rgba(255,255,255,0.05); border-radius: 8px;">
            <small class="text-muted">Warming Trend</small>
            <div class="fw-bold text-warning">+0.2°C per decade</div>
          </div>
        </div>
        <div class="col-md-4">
          <div class="text-center p-2" style="background: rgba(255,255,255,0.05); border-radius: 8px;">
            <small class="text-muted">Hottest Year</small>
            <div class="fw-bold text-danger">${Math.max(...yearlyData.map(d => d.temp)).toFixed(1)}°C</div>
          </div>
        </div>
        <div class="col-md-4">
          <div class="text-center p-2" style="background: rgba(255,255,255,0.05); border-radius: 8px;">
            <small class="text-muted">Coldest Year</small>
            <div class="fw-bold text-info">${Math.min(...yearlyData.map(d => d.temp)).toFixed(1)}°C</div>
          </div>
        </div>
      </div>
      <p class="text-muted small mt-2">
        <i class="bi bi-info-circle"></i> Data source: NASA POWER (Prediction Of Worldwide Energy Resources)
      </p>
    `;
    
    // Create chart
    setTimeout(() => {
      const ctx = document.getElementById('historicalChart').getContext('2d');
      this.chart = new Chart(ctx, {
        type: 'line',
        data: {
          labels: yearlyData.map(d => d.year),
          datasets: [{
            label: 'Average Temperature (°C)',
            data: yearlyData.map(d => d.temp),
            borderColor: 'rgb(255, 99, 132)',
            backgroundColor: 'rgba(255, 99, 132, 0.1)',
            tension: 0.1,
            fill: true,
            pointBackgroundColor: yearlyData.map(d => 
              d.temp > 28 ? '#ff6b6b' : '#4dabf7'
            ),
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: 'white' } },
            tooltip: { mode: 'index', intersect: false }
          },
          scales: {
            x: { 
              ticks: { color: 'rgba(255,255,255,0.7)' },
              grid: { color: 'rgba(255,255,255,0.1)' }
            },
            y: { 
              ticks: { color: 'rgba(255,255,255,0.7)' },
              grid: { color: 'rgba(255,255,255,0.1)' }
            }
          }
        }
      });
    }, 100);
  }

  updateProbabilityResults(probabilities) {
    const container = document.getElementById("probability-results");
    if (!container) return;
    
    container.innerHTML = "";

    const conditions = [
      {
        id: "very-hot",
        name: "Very Hot",
        icon: "thermometer-sun",
        param: ">32°C",
        color: "#ff6b6b"
      },
      {
        id: "very-cold",
        name: "Very Cold",
        icon: "thermometer-snow",
        param: "<0°C",
        color: "#4dabf7"
      },
      {
        id: "very-windy",
        name: "Very Windy",
        icon: "wind",
        param: ">7 m/s",
        color: "#51cf66"
      },
      {
        id: "very-wet",
        name: "Very Wet",
        icon: "cloud-rain-heavy",
        param: '>10 mm rain',
        color: "#339af0"
      },
      {
        id: "very-uncomfortable",
        name: "Very Uncomfortable",
        icon: "emoji-dizzy",
        param: "High heat & humidity",
        color: "#fcc419"
      },
    ];

    conditions.forEach((condition) => {
      const checkbox = document.getElementById(condition.id);
      if (checkbox && checkbox.checked) {
        const probability = probabilities[condition.id] || 0;
        
        let displayColor = condition.color;
        if (probability >= 70) displayColor = "#fa5252";
        else if (probability >= 50) displayColor = "#fd7e14";
        else if (probability >= 30) displayColor = "#fcc419";
        
        const col = document.createElement("div");
        col.className = "col-md-6 col-lg-4 mb-3 fade-in-up";

        col.innerHTML = `
          <div class="card h-100">
            <div class="card-body text-center">
              <div class="mb-2">
                <i class="bi bi-${condition.icon}" style="font-size: 2.2rem; color: ${displayColor};"></i>
              </div>
              <h5 class="card-title">${condition.name}</h5>
              <div class="probability-value" style="color: ${displayColor};">${probability}%</div>
              <div class="probability-indicator mb-2">
                <div class="probability-bar" style="width: ${probability}%; background-color: ${displayColor};"></div>
              </div>
              <div class="parameter-description small text-muted mt-1">
                ${condition.param}
              </div>
              <p class="card-text small mt-2">
                ${this.getProbabilityDescription(probability)}
              </p>
            </div>
          </div>
        `;

        container.appendChild(col);
      }
    });
    
    if (container.children.length === 0) {
      container.innerHTML = `
        <div class="col-12 text-center py-4">
          <i class="bi bi-sliders2" style="font-size: 2rem; color: #6c757d;"></i>
          <p class="mt-2 text-muted">Select weather conditions above to see probabilities</p>
        </div>
      `;
    }
  }

  updateRiskLevel(probabilities) {
    const alert = document.getElementById("overall-risk-alert");
    const riskText = document.getElementById("overall-risk");
    
    if (!alert || !riskText) return;
    
    const values = Object.entries(probabilities)
      .filter(([key]) => key.startsWith("very-"))
      .map(([_, value]) => value);

    const maxProbability = Math.max(...values);

    let riskLevel, alertClass, icon;

    if (maxProbability < 30) {
      riskLevel = "Low";
      alertClass = "success";
      icon = "bi-emoji-smile";
    } else if (maxProbability < 60) {
      riskLevel = "Moderate";
      alertClass = "warning";
      icon = "bi-emoji-neutral";
    } else {
      riskLevel = "High";
      alertClass = "danger";
      icon = "bi-emoji-frown";
    }

    alert.className = `alert alert-${alertClass} d-flex align-items-center`;
    riskText.innerHTML = `
      <i class="bi ${icon} me-2 fs-4"></i>
      <span>Overall Risk Level: <strong>${riskLevel}</strong> (${maxProbability}% max probability)</span>
    `;
  }

  updateActivityRecommendation(probabilities, currentWeather) {
    const container = document.getElementById("activity-recommendation");
    if (!container) return;
    
    const activityType = document.getElementById("activity-type").value;
    
    if (!activityType) {
      container.innerHTML = `
        <div class="text-center text-muted py-2">
          <i class="bi bi-info-circle"></i> Select an activity for personalized advice
        </div>
      `;
      return;
    }
    
    const hotProb = probabilities["very-hot"] || 0;
    const wetProb = probabilities["very-wet"] || 0;
    const windyProb = probabilities["very-windy"] || 0;
    const coldProb = probabilities["very-cold"] || 0;
    
    let recommendation = "";
    let icon = "";
    let adviceClass = "";
    
    switch(activityType) {
      case "hiking":
        if (hotProb > 60) {
          recommendation = "Too hot for hiking! Try early morning or evening.";
          icon = "🌡️";
          adviceClass = "danger";
        } else if (wetProb > 50) {
          recommendation = "High chance of rain. Trails may be slippery.";
          icon = "🌧️";
          adviceClass = "warning";
        } else if (hotProb < 30 && wetProb < 30) {
          recommendation = "Perfect conditions for hiking!";
          icon = "🏔️";
          adviceClass = "success";
        } else {
          recommendation = "Mixed conditions. Be prepared and check gear.";
          icon = "🥾";
          adviceClass = "info";
        }
        break;
        
      case "beach":
        if (hotProb > 70 && wetProb < 30) {
          recommendation = "Great beach weather! Don't forget sunscreen!";
          icon = "🏖️";
          adviceClass = "success";
        } else if (windyProb > 60) {
          recommendation = "Very windy - perfect for kite surfing!";
          icon = "🪁";
          adviceClass = "info";
        } else if (wetProb > 50) {
          recommendation = "Rain expected - maybe plan indoor activities.";
          icon = "🏠";
          adviceClass = "warning";
        } else {
          recommendation = "Decent beach weather, but stay aware of conditions.";
          icon = "⛱️";
          adviceClass = "info";
        }
        break;
        
      case "camping":
        if (wetProb > 50 || windyProb > 70) {
          recommendation = "Not ideal for camping - consider postponing.";
          icon = "⛺";
          adviceClass = "danger";
        } else if (coldProb > 50) {
          recommendation = "Cold night ahead! Pack warm sleeping bags.";
          icon = "🔥";
          adviceClass = "warning";
        } else {
          recommendation = "Good camping conditions! Enjoy the outdoors!";
          icon = "🌲";
          adviceClass = "success";
        }
        break;
        
      default:
        if (hotProb > 70) {
          recommendation = "Very hot - stay hydrated and seek shade.";
          icon = "💧";
          adviceClass = "warning";
        } else if (wetProb > 60) {
          recommendation = "Rain likely - bring an umbrella!";
          icon = "☂️";
          adviceClass = "warning";
        } else {
          recommendation = "Conditions look favorable for outdoor activities.";
          icon = "✅";
          adviceClass = "info";
        }
    }
    
    container.innerHTML = `
      <div class="recommendation-card ${adviceClass} p-3 rounded">
        <div class="d-flex align-items-center">
          <span class="display-6 me-3">${icon}</span>
          <div>
            <strong>${recommendation}</strong>
          </div>
        </div>
      </div>
    `;
  }

  getProbabilityDescription(probability) {
    if (probability >= 80) {
      return "Very likely - take precautions";
    } else if (probability >= 60) {
      return "Likely - be prepared";
    } else if (probability >= 40) {
      return "Possible - stay aware";
    } else if (probability >= 20) {
      return "Unlikely but possible";
    } else {
      return "Very unlikely";
    }
  }

  setLoading(isLoading, message = "Analyzing weather data...") {
    this.isLoading = isLoading;
    
    const submitBtn = document.getElementById("submit-btn");
    const spinner = document.getElementById("submit-spinner");
    const loadingIndicator = document.getElementById("loading-indicator");
    
    if (isLoading) {
      if (submitBtn) {
        submitBtn.disabled = true;
      }
      if (spinner) {
        spinner.classList.remove("d-none");
      }
      if (submitBtn) {
        submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${message}`;
      }
      
      if (loadingIndicator) {
        loadingIndicator.style.display = "flex";
        const loadingText = loadingIndicator.querySelector("p");
        if (loadingText) loadingText.textContent = message;
      }
    } else {
      if (submitBtn) {
        submitBtn.disabled = false;
      }
      if (spinner) {
        spinner.classList.add("d-none");
      }
      if (submitBtn) {
        submitBtn.innerHTML = 'Get Weather Probability';
      }
      
      if (loadingIndicator) {
        loadingIndicator.style.display = "none";
      }
    }
  }

  showAlert(message, type = "info") {
    const alertDiv = document.createElement("div");
    alertDiv.className = `alert alert-${type} alert-dismissible fade show position-fixed top-0 start-50 translate-middle-x mt-3`;
    alertDiv.style.zIndex = "9999";
    alertDiv.style.maxWidth = "500px";
    alertDiv.innerHTML = `
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    const existingAlerts = document.querySelectorAll(".alert.position-fixed");
    existingAlerts.forEach(alert => alert.remove());
    
    document.body.appendChild(alertDiv);
    
    setTimeout(() => {
      alertDiv.remove();
    }, 5000);
  }
}

// Initialize the app
document.addEventListener("DOMContentLoaded", () => {
  window.app = new WeatherWiseApp();
});