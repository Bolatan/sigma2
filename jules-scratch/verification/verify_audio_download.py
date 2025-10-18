from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Mock the API calls
        page.route("**/api/auth/user", lambda route: route.fulfill(status=200, json={"role": "admin"}))
        page.route("**/api/projects", lambda route: route.fulfill(status=200, json=[]))
        page.route("**/api/teams", lambda route: route.fulfill(status=200, json=[]))

        # Go to survey builder
        page.goto("http://localhost:3000/surveys/create")

        # Create a new survey
        page.get_by_label("Survey Title *").fill("Audio Test Survey")
        page.get_by_role("button", name="Add Question").click()
        page.get_by_label("Question Text *").fill("Record your voice")
        page.get_by_role('combobox').click()
        page.get_by_role('option', name='Audio Recording').click()

        # Mock the save survey action
        page.route("**/admin/surveys/actions", lambda route: route.fulfill(status=200, json={"success": True, "surveyId": "123"}))

        # Save the survey and go to the survey page
        page.get_by_role("button", name="Publish").click()
        page.goto("http://localhost:3000/survey/123")

        # Start recording
        page.get_by_role("button", name="Start Recording").click()
        page.wait_for_timeout(2000) # Record for 2 seconds
        page.get_by_role("button", name="Stop Recording").click()

        # Check for download button
        expect(page.get_by_role("button", name="Download")).to_be_visible()

        page.screenshot(path="jules-scratch/verification/verification.png")

    finally:
        context.close()
        browser.close()

with sync_playwright() as playwright:
    run(playwright)