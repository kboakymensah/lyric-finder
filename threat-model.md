# Lyric Finder – Threat Model

## 1. Application Overview

Lyric Finder is a mobile application built with React Native and Expo. Its main purpose is to help users identify songs when they only remember a few lyrics. Users can enter lyrics into the search bar, and the application uses LRCLIB to find matching songs. It also uses iTunes to retrieve additional song information.

The application uses a Cloudflare Worker as its backend to handle search requests. Users do not need to create an account or sign in to use the app. They can also save their search history, favorite songs, and playlists. Another feature allows users to manually enter a location and open it through Apple Maps.

## 2. Assets That Need Protection

There are several parts of Lyric Finder that need to be considered from a security standpoint:

- **Search history:** Previous searches that users may not want others to see.
- **Favorite songs and playlists:** Music saved by users within the application.
- **Location information:** Locations manually entered and associated with searches.
- **API and backend:** The Cloudflare Worker that processes requests from the application.
- **API credentials:** Any private keys or credentials used to communicate with external services.
- **Application availability:** Making sure users can continue searching for songs without interruptions.

## 3. Potential Threats

### Threat 1: Unauthorized Access to Saved Data

**Severity: Medium**

Since Lyric Finder allows users to save search history, favorites, and playlists, there is a possibility of someone accessing that information without permission. If the information is not properly protected on the device, someone with access to the device or its application data could potentially view it.

**Mitigation:** Check how the application stores user data and make sure sensitive information is protected. Avoid storing information that the application does not actually need.

### Threat 2: Location Data Exposure

**Severity: Medium**

Lyric Finder allows users to manually enter locations and open them in Apple Maps. Although the application does not request GPS permissions, the locations users enter could still reveal information about places they visit or are interested in.

If location information is saved alongside search history, it could become exposed if someone gains unauthorized access to the saved data.

**Mitigation:** Limit the amount of location information stored and make sure users understand when location information is being saved or shared.

### Threat 3: API Abuse

**Severity: Medium**

The application relies on a Cloudflare Worker to process search requests. An attacker could potentially send repeated or automated requests to the API. This could overload the service, affect performance, or increase resource usage.

**Mitigation:** Implement rate limiting to control how many requests can be sent within a certain period. The backend should also validate incoming requests before processing them.

### Threat 4: Malicious Input

**Severity: Medium**

Since users can enter their own lyrics, the search feature accepts input that could potentially be unexpected or intentionally harmful. Extremely long inputs or specially crafted requests could cause errors or expose weaknesses in the backend.

**Mitigation:** Add input validation, set reasonable character limits, and make sure the backend handles unexpected input safely.

### Threat 5: Third-Party Service Risks

**Severity: Low to Medium**

Lyric Finder depends on external services such as LRCLIB, iTunes, and Apple Maps. If one of these services experiences an outage or returns unexpected information, certain features of the application may stop working correctly.

There is also a privacy consideration when information is passed between the application and external services.

**Mitigation:** Validate responses from external services, handle failed requests properly, and avoid sharing unnecessary user information with third parties.

## 4. Attack Surface

The main attack surface of Lyric Finder includes:

- The search bar, where users enter lyrics.
- The Cloudflare Worker API, which receives and processes requests.
- Local application storage, where saved information may be kept.
- Connections to LRCLIB and iTunes.
- The location feature that opens user-entered locations through Apple Maps.

These are the main areas that should be reviewed during security testing because they involve user input, saved information, or communication with external services.

## 5. Security Improvements

Some security measures I would prioritize before releasing Lyric Finder publicly include:

1. Inspecting how search history, favorites, and playlists are stored.
2. Making sure API requests use HTTPS.
3. Checking that private API keys and credentials are not exposed in the application code.
4. Adding rate limiting to the Cloudflare Worker.
5. Validating user input before sending it to the backend.
6. Reviewing how location information is stored and shared.
7. Testing how the application responds to invalid requests and unavailable external services.

## 6. Conclusion

The main security concerns I identified for Lyric Finder involve protecting saved user data, maintaining location privacy, and securing communication with the backend API. Even though the application does not require accounts or automatically track users through GPS, it still handles information that should be protected. Before releasing the application, I want to review the source code more closely and test these areas to identify any actual vulnerabilities rather than just potential risks.

**Note:** This threat model is based on the application's current features and known architecture. The storage implementation and backend security controls still need to be verified through source-code inspection.