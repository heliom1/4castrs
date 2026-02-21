// Weather data services
class WeatherService {
  constructor() {
    this.cache = new Map();
    this.forecastCache = new Map();
    this.historicalCache = new Map();
    this.openWeatherApiKey = "87047127a50f175f38069b29b87ef94a";
  }

  // Get current weather conditions (OpenWeatherMap)
  async getCurrentWeather(lat, lon) {
    const cacheKey = `current:${lat.toFixed(2)},${lon.toFixed(2)}`;
    const cached = this.cache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < 30 * 60 * 1000) {
      return cached.data;
    }

    try {
      let weatherData = await this.fetchOpenWeatherCurrent(lat, lon);

      if (weatherData) {
        this.cache.set(cacheKey, {
          data: weatherData,
          timestamp: Date.now(),
        });
      }

      return weatherData;
    } catch (error) {
      console.error("Current weather error:", error);
      return this.generateMinimalFallback(lat, lon);
    }
  }

  // Fetch current weather from OpenWeatherMap
  async fetchOpenWeatherCurrent(lat, lon) {
    try {
      const response = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${this.openWeatherApiKey}&units=metric`
      );

      if (!response.ok) {
        return null;
      }

      const data = await response.json();

      return {
        temperature: Math.round(data.main.temp * 10) / 10,
        feelsLike: Math.round(data.main.feels_like * 10) / 10,
        humidity: data.main.humidity,
        pressure: data.main.pressure,
        windSpeed: Math.round(data.wind.speed * 10) / 10,
        windGust: data.wind.gust ? Math.round(data.wind.gust * 10) / 10 : null,
        windDirection: data.wind.deg,
        description: data.weather[0].description,
        icon: data.weather[0].icon,
        location: data.name || "Unknown",
        country: data.sys.country || "",
        timestamp: new Date(),
        isFallback: false,
      };
    } catch (error) {
      console.error("OpenWeatherMap fetch failed:", error);
      return null;
    }
  }

  // Get REAL NASA historical data from POWER API
  async getNASAHistoricalData(lat, lon, date) {
    const cacheKey = `nasa-real:${lat.toFixed(2)},${lon.toFixed(2)}:${date}`;
    const cached = this.historicalCache.get(cacheKey);

    if (cached) {
      console.log("Returning cached NASA data");
      return cached;
    }

    try {
      const targetDate = new Date(date);
      const month = targetDate.getMonth() + 1; // NASA uses 1-12
      const day = targetDate.getDate();
      const targetYear = targetDate.getFullYear();
      const currentYear = new Date().getFullYear();
      
      // Don't allow future dates
      if (targetYear > currentYear) {
        return {
          error: true,
          message: "Cannot provide historical data for future dates.",
        };
      }

      console.log(`Fetching REAL NASA data for ${lat}, ${lon} around ${month}/${day}`);

      // NASA POWER Daily API - Get 30 years of data for this specific location [citation:4]
      // Parameters:
      // - T2M: Temperature at 2 Meters (°C)
      // - RH2M: Relative Humidity at 2 Meters (%)
      // - WS10M: Wind Speed at 10 Meters (m/s)
      // - PRECTOTCORR: Precipitation Corrected (mm/day)
      const startYear = Math.max(1981, targetYear - 30);
      const endYear = targetYear - 1;
      
      if (startYear >= endYear) {
        // Not enough data, use what's available
        return {
          error: true,
          message: "Insufficient historical data for this date range.",
        };
      }

      // Format dates for NASA API (YYYYMMDD) [citation:4]
      const startDate = `${startYear}0101`;
      const endDate = `${endYear}1231`;

      // NASA POWER API endpoint - Daily data [citation:1][citation:4]
      const url = `https://power.larc.nasa.gov/api/temporal/daily/point`;
      
      const response = await fetch(
        `${url}?parameters=T2M,RH2M,WS10M,PRECTOTCORR&community=SB&longitude=${lon}&latitude=${lat}&start=${startDate}&end=${endDate}&format=JSON`
      );

      if (!response.ok) {
        console.warn(`NASA API error: ${response.status}`);
        throw new Error('NASA API request failed');
      }

      const data = await response.json();
      
      // Parse NASA response
      const properties = data.properties;
      const temperatures = properties.parameter.T2M || {};
      const humidities = properties.parameter.RH2M || {};
      const windSpeeds = properties.parameter.WS10M || {};
      const precipitation = properties.parameter.PRECTOTCORR || {};
      
      console.log(`Received NASA data with ${Object.keys(temperatures).length} daily records`);

      // Analyze data for the specific month/day over 30 years
      let hotDays = 0, coldDays = 0, windyDays = 0, wetDays = 0, uncomfortableDays = 0;
      let totalYears = 0;
      const yearlyTemps = {};
      
      // Process each year's data for the target date (±3 days)
      Object.keys(temperatures).forEach(dateKey => {
        if (dateKey.length === 8) { // Format: YYYYMMDD
          const dataYear = parseInt(dateKey.substring(0, 4));
          const dataMonth = parseInt(dateKey.substring(4, 6));
          const dataDay = parseInt(dateKey.substring(6, 8));
          
          // Match target month and approximate day
          if (dataMonth === month && Math.abs(dataDay - day) <= 3) {
            totalYears++;
            
            const temp = temperatures[dateKey];
            const humidity = humidities[dateKey];
            const wind = windSpeeds[dateKey];
            const rain = precipitation[dateKey];
            
            // Use actual thresholds for tropical climate
            if (temp > 32) hotDays++;
            if (temp < 20) coldDays++; // Tropical "cold"
            if (wind > 7) windyDays++;
            if (rain > 10) wetDays++;
            if (temp > 28 && humidity > 80) uncomfortableDays++;
            
            // Store for yearly trends
            if (!yearlyTemps[dataYear]) yearlyTemps[dataYear] = [];
            yearlyTemps[dataYear].push(temp);
          }
        }
      });

      // Calculate probabilities from REAL data
      const calculateProb = (count, total) => total > 0 ? Math.round((count / total) * 100) : 0;
      
      const probabilities = {
        "very-hot": calculateProb(hotDays, totalYears),
        "very-cold": calculateProb(coldDays, totalYears),
        "very-windy": calculateProb(windyDays, totalYears),
        "very-wet": calculateProb(wetDays, totalYears),
        "very-uncomfortable": calculateProb(uncomfortableDays, totalYears),
        "totalYears": totalYears,
        "dataSource": "NASA-POWER",
      };

      // Generate yearly trend data for charts (actual averages per year)
      const yearlyData = [];
      Object.keys(yearlyTemps).sort().forEach(year => {
        const avgTemp = yearlyTemps[year].reduce((a, b) => a + b, 0) / yearlyTemps[year].length;
        yearlyData.push({
          year: parseInt(year),
          temp: Math.round(avgTemp * 10) / 10,
        });
      });

      const result = {
        ...probabilities,
        yearlyData: yearlyData,
        source: "NASA POWER (MERRA-2)",
        description: `Real data from NASA's MERRA-2 assimilation model [citation:1][citation:4]`,
        validationNote: "Validated against NOAA ground stations [citation:3]",
      };

      this.historicalCache.set(cacheKey, result);
      return result;

    } catch (error) {
      console.error("NASA historical data error:", error);
      return {
        error: true,
        message: "Unable to fetch NASA data. Please try again later.",
      };
    }
  }

  // Get hourly forecast from OpenWeatherMap
  async getHourlyForecast(lat, lon, date) {
    const cacheKey = `hourly:${lat.toFixed(2)},${lon.toFixed(2)}:${date}`;
    const cached = this.forecastCache.get(cacheKey);

    if (cached) {
      return cached;
    }

    try {
      const targetDate = new Date(date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const diffTime = targetDate - today;
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays >= 0 && diffDays <= 5) {
        const forecastData = await this.getFiveDayForecast(lat, lon);
        
        if (!forecastData) {
          throw new Error('Failed to fetch forecast data');
        }
        
        const targetDateStr = targetDate.toISOString().split('T')[0];
        
        const dayForecasts = forecastData.list.filter(item => {
          const itemDate = new Date(item.dt * 1000);
          return itemDate.toISOString().split('T')[0] === targetDateStr;
        });

        if (dayForecasts.length === 0) {
          throw new Error('No forecasts available for this date');
        }

        const forecasts = dayForecasts.map(forecast => {
          const forecastTime = new Date(forecast.dt * 1000);
          const hour = forecastTime.getHours();
          const hourStr = hour.toString().padStart(2, '0');
          const period = hour < 12 ? 'AM' : 'PM';
          const displayHour = hour % 12 || 12;
          const timeStr = `${displayHour}:00 ${period}`;
          
          return {
            time: timeStr,
            hour: hourStr,
            fullHour: hour,
            dt: forecast.dt,
            dt_txt: forecast.dt_txt,
            temp: Math.round(forecast.main.temp * 10) / 10,
            feelsLike: Math.round(forecast.main.feels_like * 10) / 10,
            humidity: forecast.main.humidity,
            pressure: forecast.main.pressure,
            windSpeed: Math.round(forecast.wind.speed * 10) / 10,
            windGust: forecast.wind.gust ? Math.round(forecast.wind.gust * 10) / 10 : null,
            windDirection: forecast.wind.deg,
            description: forecast.weather[0].description,
            icon: forecast.weather[0].icon,
            rain: forecast.rain ? (forecast.rain['3h'] || 0) : 0,
            clouds: forecast.clouds.all,
            pop: forecast.pop ? Math.round(forecast.pop * 100) : 0,
          };
        });

        const morning = forecasts.filter(f => f.fullHour >= 6 && f.fullHour < 12);
        const afternoon = forecasts.filter(f => f.fullHour >= 12 && f.fullHour < 18);
        const evening = forecasts.filter(f => f.fullHour >= 18 || f.fullHour < 6);

        const result = {
          date: targetDateStr,
          allForecasts: forecasts,
          morning: morning,
          afternoon: afternoon,
          evening: evening,
          count: forecasts.length,
          dataSource: "OpenWeatherMap",
          city: forecastData.city,
        };
        
        this.forecastCache.set(cacheKey, result);
        return result;
      } else {
        return {
          error: true,
          message: "Weather forecasts are only available for dates within the next 5 days.",
        };
      }

    } catch (error) {
      console.error("Forecast fetch error:", error);
      return {
        error: true,
        message: "Unable to fetch forecast data. Please try again.",
      };
    }
  }

  // Get 5-day forecast from OpenWeatherMap
  async getFiveDayForecast(lat, lon) {
    try {
      const response = await fetch(
        `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${this.openWeatherApiKey}&units=metric`
      );

      if (!response.ok) {
        throw new Error(`Forecast API error: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Failed to fetch 5-day forecast:", error);
      return null;
    }
  }

  // Get forecast for a specific hour
  async getForecastByHour(lat, lon, date, hour) {
    try {
      const allForecasts = await this.getHourlyForecast(lat, lon, date);
      
      if (allForecasts.error) {
        return allForecasts;
      }
      
      const hourPadded = hour.toString().padStart(2, '0');
      const requestedHour = parseInt(hour);
      
      let bestForecast = null;
      let smallestDiff = 3;
      
      allForecasts.allForecasts.forEach(forecast => {
        const forecastHour = forecast.fullHour;
        let diff = Math.abs(forecastHour - requestedHour);
        if (diff > 12) diff = 24 - diff;
        
        if (diff <= smallestDiff) {
          smallestDiff = diff;
          bestForecast = forecast;
        }
      });
      
      if (!bestForecast) {
        return {
          error: true,
          message: `No forecast available near ${hour}:00 on this date`,
        };
      }
      
      // Calculate probabilities based on actual values
      const veryHotThreshold = 32;
      const veryColdThreshold = 22;
      const veryWindyThreshold = 7;
      const veryWetThreshold = 10;
      
      let hotProb = 0;
      if (bestForecast.temp >= veryHotThreshold) {
        hotProb = 100;
      } else if (bestForecast.temp >= 30) {
        hotProb = 75 + ((bestForecast.temp - 30) / 2) * 25;
      } else if (bestForecast.temp >= 28) {
        hotProb = ((bestForecast.temp - 28) / 2) * 75;
      }
      
      let coldProb = 0;
      if (bestForecast.temp <= 18) {
        coldProb = 100;
      } else if (bestForecast.temp <= veryColdThreshold) {
        coldProb = 75 + ((veryColdThreshold - bestForecast.temp) / 4) * 25;
      } else if (bestForecast.temp <= 24) {
        coldProb = ((24 - bestForecast.temp) / 2) * 75;
      }
      
      let windyProb = 0;
      if (bestForecast.windSpeed >= veryWindyThreshold) {
        windyProb = 100;
      } else if (bestForecast.windSpeed >= 5) {
        windyProb = 75 + ((bestForecast.windSpeed - 5) / 2) * 25;
      } else if (bestForecast.windSpeed >= 3) {
        windyProb = ((bestForecast.windSpeed - 3) / 2) * 75;
      }
      
      let wetProb = 0;
      if (bestForecast.rain >= veryWetThreshold) {
        wetProb = 100;
      } else if (bestForecast.rain >= 5) {
        wetProb = 50 + ((bestForecast.rain - 5) / 5) * 50;
      } else if (bestForecast.rain > 0) {
        wetProb = (bestForecast.rain / 5) * 50;
      }
      
      if (bestForecast.pop > 0) {
        const popFactor = bestForecast.pop / 100;
        const rainFactor = Math.min(1, bestForecast.rain / 10);
        wetProb = Math.max(wetProb, (popFactor * 60) + (rainFactor * 40));
      }
      
      let uncomfortableProb = 0;
      if (bestForecast.temp > 25) {
        const heatIndex = bestForecast.temp + (0.33 * bestForecast.humidity / 100 * (bestForecast.temp - 25));
        
        if (heatIndex >= 40) {
          uncomfortableProb = 100;
        } else if (heatIndex >= 35) {
          uncomfortableProb = 75 + ((heatIndex - 35) / 5) * 25;
        } else if (heatIndex >= 30) {
          uncomfortableProb = ((heatIndex - 30) / 5) * 75;
        } else if (heatIndex >= 27) {
          uncomfortableProb = ((heatIndex - 27) / 3) * 50;
        }
      }
      
      hotProb = Math.min(100, Math.max(0, Math.round(hotProb)));
      coldProb = Math.min(100, Math.max(0, Math.round(coldProb)));
      windyProb = Math.min(100, Math.max(0, Math.round(windyProb)));
      wetProb = Math.min(100, Math.max(0, Math.round(wetProb)));
      uncomfortableProb = Math.min(100, Math.max(0, Math.round(uncomfortableProb)));
      
      const probabilities = {
        "very-hot": hotProb,
        "very-cold": coldProb,
        "very-windy": windyProb,
        "very-wet": wetProb,
        "very-uncomfortable": uncomfortableProb,
        "totalYears": 1,
        "dataSource": "OpenWeatherMap",
      };
      
      return {
        ...bestForecast,
        probabilities: probabilities,
      };
      
    } catch (error) {
      console.error("Error in getForecastByHour:", error);
      return {
        error: true,
        message: "Error processing forecast data",
      };
    }
  }

  detectClimateZone(lat) {
    const absLat = Math.abs(lat);
    if (absLat < 23.5) return "tropical";
    if (absLat < 35) return "arid";
    if (absLat < 50) return "temperate";
    return "continental";
  }

  generateMinimalFallback(lat, lon) {
    const climateZone = this.detectClimateZone(lat);
    const now = new Date();
    
    let temp;
    switch(climateZone) {
      case 'tropical': temp = 28; break;
      case 'arid': temp = 32; break;
      case 'temperate': temp = 18; break;
      case 'continental': temp = 12; break;
      default: temp = 22;
    }
    
    return {
      temperature: temp,
      feelsLike: temp + 1,
      humidity: 70,
      pressure: 1013,
      windSpeed: 3,
      description: "weather data unavailable",
      icon: "02d",
      location: "Unknown",
      timestamp: now,
      isFallback: true,
    };
  }

  clearCache() {
    this.cache.clear();
    this.forecastCache.clear();
    this.historicalCache.clear();
  }
}

// Initialize weather service
const weatherService = new WeatherService();