from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        # Mock user session
        page.add_init_script("""
            window.localStorage.setItem('sb-localhost-auth-token', JSON.stringify({
                "access_token":"fake-token",
                "refresh_token":"fake-refresh-token",
                "expires_in":3600,
                "token_type":"bearer",
                "user":{
                    "id":"fake-user-id",
                    "aud":"authenticated",
                    "role":"admin",
                    "email":"admin@admin.com"
                }
            }));
        """)

        # Mock API calls
        page.route("**/rest/v1/profiles?select=role&id=eq.fake-user-id", lambda route: route.fulfill(
            status=200,
            json=[{"role": "admin"}]
        ))
        page.route("**/rest/v1/rpc/get_dashboard_stats", lambda route: route.fulfill(
            status=200,
            json={"total_surveys": 10, "active_users": 5, "total_responses": 100, "completion_rate": 80}
        ))
        page.route("**/rest/v1/teams?select=*", lambda route: route.fulfill(
            status=200,
            json=[]
        ))
        page.route("**/rest/v1/companies?select=id,name,created_at,surveys(id,title)", lambda route: route.fulfill(
            status=200,
            json=[
                {
                    "id": "1",
                    "name": "Test Company 1",
                    "created_at": "2023-01-01T00:00:00Z",
                    "surveys": [
                        {"id": "101", "title": "Survey A"},
                        {"id": "102", "title": "Survey B"}
                    ]
                },
                {
                    "id": "2",
                    "name": "Test Company 2",
                    "created_at": "2023-01-02T00:00:00Z",
                    "surveys": []
                }
            ]
        ))
        page.route("**/rest/v1/rpc/get_surveys_for_user", lambda route: route.fulfill(
            status=200,
            json=[
                {
                    "id": "101",
                    "title": "Survey A",
                    "description": "This is a survey.",
                    "status": "active",
                    "created_at": "2023-01-01T00:00:00Z",
                    "question_count": 5,
                    "response_count": 10,
                    "companies": [{"id": "1", "name": "Test Company 1"}]
                },
                {
                    "id": "102",
                    "title": "Survey B",
                    "description": "This is another survey.",
                    "status": "draft",
                    "created_at": "2023-01-02T00:00:00Z",
                    "question_count": 3,
                    "response_count": 0,
                    "companies": []
                }
            ]
        ))
        page.route("**/rest/v1/rpc/get_surveys_for_agent**", lambda route: route.fulfill(
            status=200,
            json=[]
        ))

        # Navigate directly to the admin page
        page.goto("http://localhost:3000/admin")

        # Go to the "Companies" tab and take a screenshot
        page.get_by_role("tab", name="Companies").click()
        expect(page.get_by_role("table")).to_be_visible()
        first_row = page.get_by_role("row").nth(1)
        expand_button = first_row.get_by_role("button").first
        expand_button.click()
        expanded_row = page.get_by_text("Assigned Surveys")
        expect(expanded_row).to_be_visible()
        page.screenshot(path="jules-scratch/verification/companies.png")

        # Go to the "Surveys" tab and take a screenshot
        page.get_by_role("tab", name="Surveys").click()
        expect(page.get_by_text("Assigned to:")).to_be_visible()
        page.screenshot(path="jules-scratch/verification/surveys.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)