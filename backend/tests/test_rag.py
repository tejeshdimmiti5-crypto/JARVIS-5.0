from app.rag import chunk_document, lexical_retrieve


def test_chunks_keep_page_numbers_and_retrieve_relevant_passage():
    text = "PAGE 1\nRSA uses public and private keys.\n\nPAGE 2\nAES is a symmetric cipher."
    chunks = chunk_document(text)
    assert [item.page for item in chunks] == [1, 2]
    matches = lexical_retrieve("RSA public private keys", chunks)
    assert matches and matches[0].page == 1


def test_chunking_validates_overlap():
    try:
        chunk_document("text", max_chars=10, overlap=10)
    except ValueError:
        pass
    else:
        raise AssertionError("invalid overlap was accepted")
