from app.tools import list_tools, run_tool, tool_for_text


def test_safe_calculator_and_constants():
    assert run_tool("calculator", {"expression": "2 + 3 * 4"})["result"] == 14
    assert round(run_tool("calculator", {"expression": "pi * 2"})["result"], 6) == 6.283185


def test_calculator_rejects_code_execution():
    try:
        run_tool("calculator", {"expression": "__import__('os').getcwd()"})
    except ValueError:
        pass
    else:
        raise AssertionError("unsafe expression was accepted")


def test_registered_tools_and_natural_language_commands():
    names = {item["name"] for item in list_tools()}
    assert {"calculator", "daily_briefing", "weekly_review", "study_dashboard"} <= names
    assert tool_for_text("calculate 25 * 4") == ("calculator", {"expression": "25*4"})
    assert tool_for_text("what time is it") == ("time", {})


def test_time_tool_supports_india_timezone():
    result = run_tool("time", {"timezone": "Asia/Kolkata"})
    assert result["timezone"] == "Asia/Kolkata"
    assert len(result["time"]) == 8


def test_study_dashboard_and_progress_tools():
    result = run_tool("study_dashboard", {
        "subjects": ["ML"], "notes": ["Unit 1"],
        "tasks": [{"title": "DSA", "completed": 0}, {"title": "Python", "completed": 1}]
    })
    assert result["task_count"] == 2
    assert result["completed_tasks"] == 1
    assert result["completion_percent"] == 50.0
