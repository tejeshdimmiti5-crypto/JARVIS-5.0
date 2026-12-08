from app.agent_mode import ALLOWED_AGENT_TOOLS, _context_arguments, fallback_agent_plan, parse_agent_plan


def test_agent_plan_rejects_unsafe_tools_and_caps_steps():
    plan = parse_agent_plan('{"steps":['
        '{"tool":"daily_briefing","arguments":{}},'
        '{"tool":"shell","arguments":{"command":"unsafe"}},'
        '{"tool":"focus_recommendation","arguments":{}},'
        '{"tool":"calculator","arguments":{"expression":"2+2"}}]}', max_steps=2)
    assert [step["tool"] for step in plan] == ["daily_briefing", "focus_recommendation"]
    assert all(step["tool"] in ALLOWED_AGENT_TOOLS for step in plan)


def test_agent_plan_handles_invalid_json():
    assert parse_agent_plan("not json") == []
    assert parse_agent_plan('{"steps":"invalid"}') == []


def test_fallback_agent_can_chain_read_only_tools():
    plan = fallback_agent_plan("Give me a daily briefing and recommend what I should focus on today")
    assert [step["tool"] for step in plan] == ["daily_briefing", "focus_recommendation"]


def test_agent_personal_data_arguments_come_from_local_context():
    context = {"subjects": ["Machine Learning"], "notes": ["Revision"], "tasks": [{"title": "Revise Unit 1"}]}
    args = _context_arguments("study_dashboard", context, {
        "subjects": ["untrusted subject"], "notes": ["untrusted note"], "tasks": [{"title": "untrusted task"}]
    })
    assert args == context
